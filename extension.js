'use strict';
// OpenDSS BR Tools 3.1: somente edição. Não executa simulações ou o motor OpenDSS.
const vscode=require('vscode');
const path=require('path');
const fs=require('fs');
const {formatDss}=require('./formatter');
const {checkText}=require('./diagnostics');
const {suggestions}=require('./intellisense');
const {commands,classes,common,sets,values,refs,className,propertyName,canonicalProperty}=require('./catalog');
const {contextAt,pairs,stripComment,fileDirective,declaration,normalize,isComment}=require('./parser');
const {analyzePathInput,matchingFileSuggestions}=require('./filepaths');
const {parseDocument,buildIndex,symbolAt,occurrences,suggestionsFor,qualified}=require('./project-index');
const {helpFor,documentationFor,richDocumentation}=require('./help');
const {analyzeAssignment}=require('./cursor-context');
const selector={language:'opendss-br',scheme:'file'};
const IGNORED='{.git,node_modules,.vscode-test,dist,out,build,.venv,venv,__pycache__}';
const pathCache=new Map();const indexCache=new Map();
const timers=new Map();
function isDss(doc){return doc.languageId==='opendss-br';}
const lc=s=>String(s||'').toLowerCase();
function conf(uri){return vscode.workspace.getConfiguration('opendssbr',uri);}
function md(title,body,example){
  const lines=[`### ${title}`,'**O que faz**',body];
  if(example)lines.push('**Exemplo de uso**',"```text\n"+example+"\n```");
  lines.push('---','_Explicações em português; sintaxe inserida no idioma original do OpenDSS. Consulte `Help` no motor da sua versão._');
  return new vscode.MarkdownString(lines.join('\n\n'));
}
async function localFiles(directory,maxDepth=4,cap=2000){
  const result=[],ignored=new Set(['.git','node_modules','.vscode-test','dist','out','build','.venv','venv','__pycache__']);
  async function walk(folder,depth){
    if(depth>maxDepth||result.length>=cap)return;
    let entries;try{entries=await fs.promises.readdir(folder,{withFileTypes:true});}catch{return;}
    for(const e of entries){
      if(result.length>=cap)return;
      if(ignored.has(e.name)||e.isSymbolicLink())continue;
      const absolute=path.join(folder,e.name);
      if(e.isDirectory())await walk(absolute,depth+1);
      else if(e.isFile())result.push(absolute);
    }
  }
  await walk(directory,0);return result;
}
async function projectFiles(doc){
  const folder=vscode.workspace.getWorkspaceFolder(doc.uri);
  const base=path.dirname(doc.uri.fsPath);
  const cacheKey=folder?folder.uri.toString():base;
  const cached=pathCache.get(cacheKey);
  if(cached&&cached.until>Date.now())return cached.promise;
  const promise=(async()=>{
    let urls=[];
    if(folder){
      // Buscar arquivos .dss e arquivos de dados, não todo o conteúdo da workspace.
      const include='**/*.{dss,DSS,csv,CSV,txt,TXT,dat,DAT,dbl,DBL,sng,SNG}';
      urls=await vscode.workspace.findFiles(new vscode.RelativePattern(folder,include),`**/${IGNORED}/**`,4000);
    }else urls=(await localFiles(base)).map(p=>vscode.Uri.file(p));
    const map=new Map([[doc.uri.fsPath,doc.uri.fsPath]]);
    for(const uri of urls)if(uri.scheme==='file')map.set(uri.fsPath,uri.fsPath);
    return [...map.values()];
  })();
  pathCache.set(cacheKey,{promise,until:Date.now()+10000});return promise;
}
function invalidate(){indexCache.clear();pathCache.clear();}
async function getIndex(doc){
  const folder=vscode.workspace.getWorkspaceFolder(doc.uri);
  const key=folder?folder.uri.toString():path.dirname(doc.uri.fsPath);
  if(indexCache.has(key))return indexCache.get(key);
  const promise=(async()=>{
    const files=(await projectFiles(doc)).filter(f=>/\.dss$/i.test(f)).slice(0,conf(doc.uri).get('index.maxFiles',2000));
    const open=new Map(vscode.workspace.textDocuments.filter(d=>d.uri.scheme==='file'&&/\.dss$/i.test(d.uri.fsPath)).map(d=>[d.uri.fsPath,d]));
    const source=[];
    for(const file of files){
      const opened=open.get(file);let body;
      if(opened)body=opened.getText();
      else{
        try{const stat=await fs.promises.stat(file);if(stat.size>2_000_000)continue;body=await fs.promises.readFile(file,'utf8');}
        catch{continue;}
      }
      source.push({uri:vscode.Uri.file(file),text:body});
    }
    if(!source.some(s=>s.uri.fsPath===doc.uri.fsPath))source.push({uri:doc.uri,text:doc.getText()});
    return buildIndex(source);
  })();
  indexCache.set(key,promise);
  try{return await promise;}catch(e){indexCache.delete(key);throw e;}
}
function completionRange(doc,pos,type){
  const before=doc.lineAt(pos.line).text.slice(0,pos.character);
  if(type==='object-name'){
    const m=before.match(/\.([\w-]*)$/);if(m)return new vscode.Range(pos.line,pos.character-m[1].length,pos.line,pos.character);
  }
  const m=type==='value'||type==='reference'||type==='bus'?before.match(/[\w-]*$/):before.match(/[%a-z_][\w%]*$/i);
  return new vscode.Range(pos.line,pos.character-(m?.[0].length||0),pos.line,pos.character);
}
function currentProperty(line,column){
  const a=analyzeAssignment(stripComment(line.slice(0,column)));
  // Uma propriedade com valor completo e espaço final já foi encerrada.
  if(!a.property || !['empty','scalar','collection','finished','unfinished'].includes(a.state))return null;
  return {name:a.property,value:a.value,state:a.state};
}
function currentObjectNameContext(doc,pos){
  const prefix=stripComment(doc.lineAt(pos.line).text.slice(0,pos.character));
  const m=prefix.match(/^\s*(edit|enable|disable|select)\s+([a-z][\w]*)\.([\w-]*)$/i);
  return m?{type:className(m[2])||m[2],value:m[3]}:null;
}
function directFileAt(doc,pos){
  const d=fileDirective(doc.lineAt(pos.line).text);
  if(d&&pos.character>=d.start&&pos.character<=d.start+d.length)return d;
  return null;
}
function findRelative(doc,value){
  if(!value)return null;
  const filename=path.isAbsolute(value)?value:path.resolve(path.dirname(doc.uri.fsPath),value);
  return fs.existsSync(filename)?vscode.Uri.file(filename):null;
}
function symbolInDoc(doc,pos){
  const parsed=parseDocument(doc.getText(),doc.uri);
  return symbolAt(parsed,pos.line,pos.character);
}
function locationsFor(items){return items.map(s=>new vscode.Location(s.uri,new vscode.Range(s.line,s.start,s.line,s.end)));}
function completionItem(s,range){
  const kinds={command:vscode.CompletionItemKind.Keyword,class:vscode.CompletionItemKind.Class,property:vscode.CompletionItemKind.Property,
    value:vscode.CompletionItemKind.EnumMember,reference:vscode.CompletionItemKind.Reference,bus:vscode.CompletionItemKind.Variable};
  const c=new vscode.CompletionItem(s.label,kinds[s.kind]||vscode.CompletionItemKind.Text);
  // O campo detail é uma linha curta por limitação do VS Code. O texto completo
  // fica na documentação Markdown expansível à direita da lista.
  c.detail=(s.description||'Sugestão OpenDSS').split('\n')[0].slice(0,95);
  if(s.kind==='property'){
    const ctxType=s.ctxType||null;
    const full=richDocumentation(s.key||String(s.label).replace(/=$/,''),ctxType,common,sets);
    c.documentation=new vscode.MarkdownString(full);
  }else c.documentation=md(s.label,s.description||'Propriedade ou valor OpenDSS.',s.example||null);
  c.insertText=s.snippet?new vscode.SnippetString(s.insert):s.insert||s.label;
  c.range=range;
  if(s.sort)c.sortText=s.sort;
  return c;
}
function addUnique(out,seen,item){const key=lc(item.label);if(!seen.has(key)){out.push(item);seen.add(key);}}
function snippetsFor(){
  return [
    {label:'Linha (Line)',type:'Line',content:'New Line.${1:L1} phases=${2:3} bus1=${3:B1} bus2=${4:B2} length=${5:1} units=${6:km} r1=${7:0.1} x1=${8:0.2} c1=${9:0}'},
    {label:'Transformador (Transformer)',type:'Transformer',content:'New Transformer.${1:T1} phases=${2:3} windings=${3:2} XHL=${4:5}\n~ wdg=1 bus=${5:B1} conn=${6:wye} kV=${7:13.8} kVA=${8:10000}\n~ wdg=2 bus=${9:B2} conn=${10:wye} kV=${11:230} kVA=${12:10000}'},
    {label:'Carga (Load)',type:'Load',content:'New Load.${1:C1} phases=${2:3} bus1=${3:B1} conn=${4:wye} kV=${5:13.8} kW=${6:1000} kvar=${7:500} model=${8:1}'},
    {label:'Gerador (Generator)',type:'Generator',content:'New Generator.${1:G1} phases=${2:3} bus1=${3:B1} kV=${4:13.8} kW=${5:1000} kvar=${6:0} kVA=${7:1500} model=${8:1}'},
    {label:'PVSystem',type:'PVSystem',content:'New PVSystem.${1:FV1} phases=${2:3} bus1=${3:B1} kV=${4:13.8} kVA=${5:1500} Pmpp=${6:1200} irradiance=${7:1}'},
    {label:'LoadShape',type:'LoadShape',content:'New LoadShape.${1:Curva1} npts=${2:24} interval=${3:1} mult=[${4:1 1 1}]'}
  ];
}
function activate(context){
  const completion={async provideCompletionItems(doc,pos){
    const line=doc.lineAt(pos.line).text;
    const pathInput=analyzePathInput(line,pos.character);
    if(pathInput){
      const targetFiles=await projectFiles(doc);
      const hits=matchingFileSuggestions(pathInput,doc.uri.fsPath,targetFiles,180);
      const range=new vscode.Range(pos.line,pathInput.start,pos.line,pathInput.end);
      return new vscode.CompletionList(hits.map((hit,i)=>{
        const c=new vscode.CompletionItem(hit.relative,vscode.CompletionItemKind.File);
        c.detail=pathInput.kind==='dss'?'Arquivo DSS do projeto':'Arquivo de dados do projeto';
        c.documentation=md(hit.base,`Arquivo encontrado: **${hit.relative}**. Caminho sugerido relativo ao arquivo que está sendo editado. Atenção: o diretório efetivo pode mudar após Compile.`);
        c.insertText=hit.insert;c.range=range;c.filterText=pathInput.typed?`${pathInput.typed} ${hit.relative}`:hit.relative;c.sortText=String(i).padStart(4,'0');
        return c;
      }),true);
    }
    const lines=doc.getText().split(/\r?\n/),found=suggestions(lines,pos.line,pos.character);
    if(found.type==='none'||found.type==='waiting-value')return [];
    const out=[],seen=new Set(),range=completionRange(doc,pos,found.type==='array-value'||found.type==='array-reference'?'value':found.type);
    // Nome de objeto depois de Edit/Enable/Disable/Select e Classe.
    const objectCtx=currentObjectNameContext(doc,pos);
    const needRef=found.type==='reference'||objectCtx||found.type==='object-name';
    const value=currentProperty(line,pos.character);
    const activeValue=['value','reference','array-reference','array-value'].includes(found.type);
    const busContext=activeValue&&value&&['bus','bus1','bus2','buses'].includes(value.name);
    const likeContext=activeValue&&value?.name==='like';
    const genericContext=activeValue&&value&&['element','monitoredobj','switchedobj','derlist','pvlist'].includes(value.name);
    if(!busContext&&!objectCtx&&!genericContext&&!likeContext)for(const s of found.items||[])addUnique(out,seen,completionItem({...s,ctxType:found.ctx?.type||((found.type==='set')?'Set':null)},range));
    const useIndex=needRef||busContext||likeContext||genericContext||found.type==='array-reference';
    if(useIndex){
      const idx=await getIndex(doc);
      if(busContext&&conf(doc.uri).get('suggestions.buses',true)){
        const opts=suggestionsFor(idx,'bus');
        const prefix=line.slice(0,pos.character);
        const busMatch=prefix.match(/([a-z_][\w-]*)(?:\.\d+)*$/i);
        const busRange=busMatch?new vscode.Range(pos.line,pos.character-busMatch[0].length,pos.line,pos.character-busMatch[0].length+busMatch[1].length):completionRange(doc,pos,'bus');
        // Mesmo com BUS1=B3.1.2, a substituição atua somente no nome-base.
        for(const b of opts.slice(0,500))addUnique(out,seen,completionItem({label:b.name,insert:b.name,kind:'bus',description:'Barra identificada em arquivo DSS do projeto. A numeração dos nós (quando existente) é preservada.'},busRange));
      }else if(conf(doc.uri).get('suggestions.projectSymbols',true)){
        const type=objectCtx?.type||(likeContext?contextAt(lines,pos.line).type:found.refClass)||null;
        const entries=suggestionsFor(idx,'definition',type||'');
        const before=line.slice(0,pos.character);
        const isQualified=genericContext&&/[a-z][\w]*\.[\w-]*$/i.test(before);
        const refRange=completionRange(doc,pos,objectCtx?'object-name':'reference');
        for(const entry of entries.slice(0,500)){
          const label=genericContext&&!isQualified?`${entry.type}.${entry.name}`:entry.name;
          // Após 'element=Line.', exibir apenas elementos Line, sem duplicar 'Line.'.
          if(isQualified){const m=before.match(/([a-z][\w]*)\.[\w-]*$/i);if(m&&lc(entry.type)!==lc(m[1]))continue;}
          addUnique(out,seen,completionItem({label,insert:label,kind:'reference',description:`${entry.type}.${entry.name} — ${path.basename(entry.uri.fsPath)}`},refRange));
        }
      }
    }
    return out;
  }};
  context.subscriptions.push(vscode.languages.registerCompletionItemProvider(selector,completion,' ','=','.','/','\\','"',"'",'(', '[', ','));
  context.subscriptions.push(vscode.languages.registerHoverProvider(selector,{
    async provideHover(doc,pos){
      if(isComment(doc.lineAt(pos.line).text))return;
      const symbol=symbolInDoc(doc,pos);
      if(symbol){
        const idx=await getIndex(doc);
        const count=occurrences(idx,symbol).length;
        if(symbol.kind==='bus')return new vscode.Hover(md(`Barra ${symbol.name}`,`Barra utilizada na rede. Identificada em **${count}** posição(ões) dos arquivos do projeto. O nome não diferencia maiúsculas/minúsculas. F12 procura a primeira ocorrência; F2 renomeia referências reconhecidas.`));
        return new vscode.Hover(md(`${symbol.type}.${symbol.name}`,`Elemento ${symbol.kind==='definition'?'declarado':'referenciado'} no projeto. **${count}** ocorrência(s) reconhecidas. Pressione F12 para navegar, Shift+F12 para localizar referências ou F2 para renomear.`));
      }
      const range=doc.getWordRangeAtPosition(pos,/%?[a-z_][a-z0-9_%]*/i);
      if(!range)return;
      const word=doc.getText(range),key=normalize(word),line=doc.lineAt(pos.line).text;
      const before=line.slice(0,range.start.character);
      const cmd=Object.keys(commands).find(k=>normalize(k)===key);
      if(cmd&&/^\s*$/.test(before))return new vscode.Hover(md(`${cmd} — comando`,commands[cmd],helpFor('command',cmd).example),range);
      const klass=className(word);
      if(klass&&/\b(?:new|edit)\s+(?:object\s*=\s*)?$/i.test(before))return new vscode.Hover(md(`${klass} — classe`,classes[klass],helpFor('class',klass).example),range);
      const prop=propertyName(word);
      if(prop&&(/\bset\b/i.test(line)||/\b(new|edit)\b/i.test(line)||line.trimStart().startsWith('~'))){
        const ctx=contextAt(doc.getText().split(/\r?\n/),pos.line);
        const h=documentationFor(prop,ctx.type,common,sets);
        return new vscode.Hover(new vscode.MarkdownString(richDocumentation(prop,ctx.type,common,sets)),range);
      }
      const propValue=currentProperty(line,range.end.character);
      if(propValue&&values[propValue.name]?.some(v=>lc(v)===key))
        return new vscode.Hover(md(word,`Valor reconhecido no catálogo para a propriedade ${propValue.name}. Opções e significado podem variar conforme o modelo.`),range);
    }
  }));
  context.subscriptions.push(vscode.languages.registerDocumentFormattingEditProvider(selector,{
    provideDocumentFormattingEdits(doc){
      const cfg=vscode.workspace.getConfiguration('opendssbr.format',doc.uri);
      const before=doc.getText(),after=formatDss(before,{indentContinuation:cfg.get('indentContinuation',true),indent:' '.repeat(cfg.get('indentSize',4))});
      if(after===before)return [];
      const end=doc.lineAt(doc.lineCount-1);
      return [vscode.TextEdit.replace(new vscode.Range(0,0,end.lineNumber,end.text.length),after)];
    }
  }));
  context.subscriptions.push(vscode.commands.registerCommand('opendssbr.formatFile',async()=>{
    const editor=vscode.window.activeTextEditor;
    if(!editor||!isDss(editor.document))return vscode.window.showInformationMessage('Abra um arquivo .dss para formatar.');
    await vscode.commands.executeCommand('editor.action.formatDocument');
  }));
  context.subscriptions.push(vscode.commands.registerCommand('opendssbr.insertComponent',async()=>{
    const editor=vscode.window.activeTextEditor;
    if(!editor||!isDss(editor.document))return vscode.window.showInformationMessage('Abra um arquivo .dss para inserir um componente.');
    const chosen=await vscode.window.showQuickPick(snippetsFor().map(o=>({label:o.label,description:`Inserir modelo de ${o.type} com campos editáveis`,value:o.content})),{placeHolder:'Escolha um componente OpenDSS (código em inglês, ajuda em português)'});
    if(chosen)await editor.insertSnippet(new vscode.SnippetString(chosen.value));
  }));
  context.subscriptions.push(vscode.commands.registerCommand('opendssbr.showHelp',async()=>{
    const editor=vscode.window.activeTextEditor;
    if(!editor||!isDss(editor.document))return vscode.window.showInformationMessage('Abra um arquivo .dss para consultar a ajuda.');
    const pos=editor.selection.active,doc=editor.document;
    const range=doc.getWordRangeAtPosition(pos,/%?[a-z_][a-z0-9_%]*/i);
    if(!range)return vscode.window.showInformationMessage('Coloque o cursor sobre uma propriedade OpenDSS.');
    const prop=doc.getText(range),ctx=contextAt(doc.getText().split(/\r?\n/),pos.line);
    const body=richDocumentation(prop,ctx.type,common,sets);
    const helpDoc=await vscode.workspace.openTextDocument({content:'# Ajuda OpenDSS BR\n\n'+body,language:'markdown'});
    await vscode.window.showTextDocument(helpDoc,{preview:true,viewColumn:vscode.ViewColumn.Beside});
  }));
  context.subscriptions.push(vscode.languages.registerDocumentSymbolProvider(selector,{
    provideDocumentSymbols(doc){
      const rows=doc.getText().split(/\r?\n/),symbols=[];
      for(let i=0;i<rows.length;i++){
        const d=declaration(rows[i]);if(!d)continue;
        const range=new vscode.Range(i,0,i,rows[i].length);
        const sel=new vscode.Range(i,d.start,i,d.start+d.length);
        const kind=/transformer|autotrans/i.test(d.type)?vscode.SymbolKind.Class:vscode.SymbolKind.Object;
        symbols.push(new vscode.DocumentSymbol(`${d.type}.${d.name}`,d.action==='new'?'Definição':'Edição',kind,range,sel));
      }
      return symbols;
    }
  }));
  context.subscriptions.push(vscode.languages.registerDocumentLinkProvider(selector,{
    provideDocumentLinks(doc){
      const out=[];
      for(let i=0;i<doc.lineCount;i++){
        const d=fileDirective(doc.lineAt(i).text);if(!d)continue;
        const dest=findRelative(doc,d.value);if(!dest)continue;
        const link=new vscode.DocumentLink(new vscode.Range(i,d.start,i,d.start+d.length),dest);
        link.tooltip='Abrir arquivo DSS referido';out.push(link);
      }
      return out;
    }
  }));
  context.subscriptions.push(vscode.languages.registerDefinitionProvider(selector,{
    async provideDefinition(doc,pos){
      const d=directFileAt(doc,pos);
      if(d){const uri=findRelative(doc,d.value);return uri?new vscode.Location(uri,new vscode.Position(0,0)):undefined;}
      const symbol=symbolInDoc(doc,pos);if(!symbol)return;
      const idx=await getIndex(doc);
      const defs=symbol.kind==='bus'?(idx.busMap.get(lc(symbol.name))||[]):(idx.known.get(qualified(symbol.type,symbol.name))||[]);
      return locationsFor(symbol.kind==='bus'?defs.slice(0,10):defs);
    }
  }));
  context.subscriptions.push(vscode.languages.registerReferenceProvider(selector,{
    async provideReferences(doc,pos,ctx){
      const symbol=symbolInDoc(doc,pos);if(!symbol)return [];
      const idx=await getIndex(doc);
      const all=occurrences(idx,symbol);
      return locationsFor(ctx.includeDeclaration?all:all.filter(s=>s.kind!=='definition'));
    }
  }));
  context.subscriptions.push(vscode.languages.registerRenameProvider(selector,{
    prepareRename(doc,pos){
      if(!conf(doc.uri).get('navigation.renameEnabled',true))throw new Error('Renomeação desativada nas configurações OpenDSS BR Tools.');
      const symbol=symbolInDoc(doc,pos);
      if(!symbol)throw new Error('Selecione o nome de um elemento ou barra reconhecida (não um comando ou caminho).');
      return {range:new vscode.Range(symbol.line,symbol.start,symbol.line,symbol.end),placeholder:symbol.name};
    },
    async provideRenameEdits(doc,pos,newName){
      if(!/^[a-z_][\w-]*$/i.test(newName))throw new Error('Use um nome sem espaços, pontos ou caracteres especiais.');
      const symbol=symbolInDoc(doc,pos);if(!symbol)return;
      const idx=await getIndex(doc);
      if(symbol.kind==='bus'){
        if(lc(symbol.name)!==lc(newName)&&idx.busMap.has(lc(newName)))throw new Error('Já existe uma barra com esse nome no projeto.');
      }else{
        const definitions=idx.known.get(qualified(symbol.type,symbol.name))||[];
        if(definitions.length>1)throw new Error('Há mais de uma definição desse nome no espaço de trabalho. Renomeie manualmente para evitar alterações em circuitos distintos.');
        if(lc(symbol.name)!==lc(newName)&&idx.known.has(qualified(symbol.type,newName)))throw new Error('Já existe um objeto da mesma classe com esse nome.');
      }
      const ws=new vscode.WorkspaceEdit();
      for(const s of occurrences(idx,symbol))ws.replace(s.uri,new vscode.Range(s.line,s.start,s.line,s.end),newName);
      return ws;
    }
  }));
  const diags=vscode.languages.createDiagnosticCollection('OpenDSS BR');
  context.subscriptions.push(diags);
  function validate(doc){
    if(!isDss(doc)||doc.uri.scheme!=='file')return;
    const cfg=conf(doc.uri);
    if(!cfg.get('diagnostics.enabled',true)){diags.delete(doc.uri);return;}
    const issues=checkText(doc.getText(),doc.uri.fsPath,{
      checkPaths:cfg.get('diagnostics.checkPaths',true),unknownProperties:cfg.get('diagnostics.unknownProperties','off')
    });
    const max=cfg.get('diagnostics.maxProblems',200);
    const base=issues.slice(0,max).map(issue=>{
      const row=doc.lineAt(issue.line).text;
      const start=Math.min(issue.start,row.length),end=Math.min(start+issue.length,row.length);
      const d=new vscode.Diagnostic(new vscode.Range(issue.line,start,issue.line,end),issue.message,
        issue.level==='information'?vscode.DiagnosticSeverity.Information:vscode.DiagnosticSeverity.Warning);
      d.source='OpenDSS BR';d.code=issue.replacement?`fix:${issue.replacement}`:'info';return d;
    });
    diags.set(doc.uri,base);
    if(cfg.get('diagnostics.references',false)){
      const version=doc.version;
      getIndex(doc).then(index=>{
        if(doc.isClosed||(version!==undefined&&doc.version!==version)||!isDss(doc))return;
        const parsed=parseDocument(doc.getText(),doc.uri),extra=[];
        for(const ref of parsed.references){
          if(index.known.has(qualified(ref.type,ref.name)))continue;
          // Informação, não erro: arquivos externos ou comandos dinâmicos podem criar o objeto.
          const warning=new vscode.Diagnostic(
            new vscode.Range(ref.line,ref.start,ref.line,ref.end),
            `Referência '${ref.type}.${ref.name}' não localizada nos arquivos DSS indexados. Confira a pasta e os Redirect/Compile; isso não prova erro no circuito.`,
            vscode.DiagnosticSeverity.Information);
          warning.source='OpenDSS BR';warning.code='reference-info';extra.push(warning);
          if(base.length+extra.length>=max)break;
        }
        diags.set(doc.uri,[...base,...extra]);
      }).catch(()=>{});
    }
  }
  for(const doc of vscode.workspace.textDocuments)validate(doc);
  context.subscriptions.push(vscode.workspace.onDidOpenTextDocument(doc=>{invalidate();validate(doc);}));
  context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(e=>{
    if(!isDss(e.document))return;
    invalidate();const key=e.document.uri.toString();
    if(timers.has(key))clearTimeout(timers.get(key));
    timers.set(key,setTimeout(()=>{timers.delete(key);validate(e.document);},350));
  }));
  context.subscriptions.push(vscode.workspace.onDidSaveTextDocument(doc=>{invalidate();validate(doc);}));
  context.subscriptions.push(vscode.workspace.onDidCloseTextDocument(doc=>{invalidate();diags.delete(doc.uri);}));
  context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e=>{
    if(e.affectsConfiguration('opendssbr')){invalidate();for(const d of vscode.workspace.textDocuments)validate(d);}
  }));
  context.subscriptions.push(vscode.languages.registerCodeActionsProvider(selector,{
    provideCodeActions(doc,range,ctx){
      const actions=[];
      for(const issue of ctx.diagnostics){
        if(issue.source!=='OpenDSS BR'||!String(issue.code||'').startsWith('fix:'))continue;
        const replacement=String(issue.code).slice(4);
        const quick=new vscode.CodeAction(`Corrigir para '${replacement}'`,vscode.CodeActionKind.QuickFix);
        quick.diagnostics=[issue];quick.edit=new vscode.WorkspaceEdit();
        quick.edit.replace(doc.uri,issue.range,replacement);quick.isPreferred=true;actions.push(quick);
      }
      return actions;
    }
  },{providedCodeActionKinds:[vscode.CodeActionKind.QuickFix]}));
  const watcher=vscode.workspace.createFileSystemWatcher('**/*.{dss,DSS,csv,CSV,txt,TXT,dat,DAT,dbl,DBL,sng,SNG}');
  context.subscriptions.push(watcher,watcher.onDidCreate(invalidate),watcher.onDidDelete(invalidate),watcher.onDidChange(invalidate));
  context.subscriptions.push({dispose(){for(const v of timers.values())clearTimeout(v);}});
}
function deactivate(){}
module.exports={activate,deactivate};
