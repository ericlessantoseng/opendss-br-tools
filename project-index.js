'use strict';
// Índice estático e conservador: não executa comandos DSS, não altera modelos.
// Identificadores do OpenDSS são comparados sem considerar caixa, sem reescrever a grafia.
const {pairs,declaration,stripComment,normalize}=require('./parser');
const {refs,className}=require('./catalog');
const BUS_PROPS=new Set(['bus','bus1','bus2','buses']);
const INDIRECT={...refs,like:'$current',wires:'WireData',cncables:'CNData',tscables:'TSData',xfmrcode:'XfmrCode',fusecurve:'TCC_Curve',tcccurve:'TCC_Curve',tcc_curve:'TCC_Curve',r_curve:'XYCurve',x_curve:'XYCurve',c_curve:'XYCurve'};
const QUALIFIED_PROPS=new Set(['element','monitoredobj','switchedobj','derlist','pvlist','generator','circuitmodel']);
const BUSES_REGEX=/(?:^|[\s\[,('"=])([a-z_][\w-]*)(?:\.\d+)*(?=$|[\s\]),'";])/gi;
const QUAL_REGEX=/\b([a-z_][\w]*)\.([a-z_][\w-]*)\b/gi;
function qualified(type,name){return `${normalize(type)}.${normalize(name)}`;}
function parseDocument(text,uri){
  const definitions=[],references=[],buses=[],directives=[],lines=String(text).split(/\r?\n/);
  let active=null;
  function add(kind,item){({definition:definitions,reference:references,bus:buses})[kind].push({...item,uri,kind});}
  for(let row=0;row<lines.length;row++){
    const code=stripComment(lines[row]);
    const d=declaration(code);
    if(d){
      const start=d.start+d.full.indexOf('.')+1;
      const symbol={type:className(d.type)||d.type,name:d.name,line:row,start,end:start+d.name.length,full:d.full};
      if(d.action==='new')add('definition',symbol);
      else add('reference',symbol);
      active={type:symbol.type,name:symbol.name};
    }else if(/^\s*(?:~|more\b)/i.test(code)){
      // Propriedades em linhas de continuação pertencem ao último objeto.
    }else if(code.trim())active=null;
    // Referências diretas: Disable Line.X / Enable Load.Y / Select Line.Z
    const direct=code.match(/^\s*(?:enable|disable|select)\s+([a-z][\w]*)\.([\w-]+)/i);
    if(direct){
      const all=`${direct[1]}.${direct[2]}`;
      const col=code.toLowerCase().indexOf(all.toLowerCase(),direct.index);
      add('reference',{type:className(direct[1])||direct[1],name:direct[2],line:row,start:col+direct[1].length+1,end:col+all.length,full:all});
    }
    if(!d&&!active)continue;
    for(const p of pairs(code)){
      const key=normalize(p.name);
      if(!BUS_PROPS.has(key)&&INDIRECT[key]===undefined&&!QUALIFIED_PROPS.has(key))continue;
      const start=p.valueStart,end=p.valueEnd;
      const value=code.slice(start,end);
      if(BUS_PROPS.has(key)){
        let m;
        BUSES_REGEX.lastIndex=0;
        while((m=BUSES_REGEX.exec(value))){
          const s=start+m.index+m[0].indexOf(m[1]);
          // Ignore file-like expressions and numeric phase terminal suffixes.
          if(/\b(?:file|csvfile|sngfile|dblfile)\s*=/i.test(value.slice(Math.max(0,m.index-12),m.index)))continue;
          add('bus',{name:m[1],line:row,start:s,end:s+m[1].length,type:'Bus'});
        }
      }else{
        let type=INDIRECT[key]||null;
        if(type==='$current')type=active?.type||null;
        if(!type&&key!=='element'&&!QUALIFIED_PROPS.has(key))continue;
        if(type){
          // Propriedades de referência simples (linecode=LC1, daily=CurvaDia).
          const m=value.match(/^\s*[\[('"]?\s*([\w-]+)/);
          if(!m)continue;
          const found=m[1],relative=value.indexOf(found,m.index||0);
          // Elementos qualificados podem estar em propriedades gerais.
          const qualify=value.match(/^\s*[\[('"]?\s*([a-z][\w]*)\.([\w-]+)/i);
          if(qualify){
            const qstart=start+value.indexOf(qualify[2],value.indexOf(qualify[1])+qualify[1].length);
            add('reference',{type:className(qualify[1])||qualify[1],name:qualify[2],line:row,start:qstart,end:qstart+qualify[2].length,full:qualify[0].trim()});
          }else{
            const s=start+relative;
            add('reference',{type,name:found,line:row,start:s,end:s+found.length,full:`${type}.${found}`});
          }
        }else{
          // Element=Line.L1 e listas como DERList=[PVSystem.FV1, PVSystem.FV2].
          let match;QUAL_REGEX.lastIndex=0;
          while((match=QUAL_REGEX.exec(value))){
            const qtype=className(match[1]);if(!qtype)continue;
            const s=start+match.index+match[1].length+1;
            add('reference',{type:qtype,name:match[2],line:row,start:s,end:s+match[2].length,full:match[0]});
          }
        }
      }
    }
  }
  return {uri,definitions,references,buses,lines};
}
function buildIndex(documents){
  const files=documents.map(doc=>parseDocument(doc.text,doc.uri));
  const definitions=files.flatMap(d=>d.definitions),references=files.flatMap(d=>d.references),buses=files.flatMap(d=>d.buses);
  const known=new Map();for(const d of definitions){const key=qualified(d.type,d.name);if(!known.has(key))known.set(key,[]);known.get(key).push(d);}
  const busMap=new Map();for(const b of buses){const key=normalize(b.name);if(!busMap.has(key))busMap.set(key,[]);busMap.get(key).push(b);}
  return {files,definitions,references,buses,known,busMap};
}
function symbolAt(parsed,line,character){
  const entries=[...parsed.definitions,...parsed.references,...parsed.buses];
  // Usar posição exata do identificador; nunca incluir ponto ou sufixo de nó da barra.
  return entries.find(s=>s.line===line && character>=s.start && character<=s.end) || null;
}
function matchesSymbol(a,b){
  if(a.kind==='bus'||b.kind==='bus')return a.kind==='bus'&&b.kind==='bus'&&normalize(a.name)===normalize(b.name);
  return qualified(a.type,a.name)===qualified(b.type,b.name);
}
function occurrences(index,symbol){
  if(!symbol)return [];
  const data=symbol.kind==='bus'?[...index.buses]:[...index.definitions,...index.references];
  return data.filter(s=>matchesSymbol(s,symbol));
}
function suggestionsFor(index,kind,type=''){
  const src=kind==='bus'?index.buses:index.definitions.filter(s=>!type||normalize(s.type)===normalize(type));
  const seen=new Set(),out=[];
  for(const s of src){const key=normalize(s.name);if(seen.has(key))continue;seen.add(key);out.push(s);}
  return out.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true}));
}
module.exports={parseDocument,buildIndex,symbolAt,occurrences,suggestionsFor,matchesSymbol,qualified};
