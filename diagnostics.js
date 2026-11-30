'use strict';
const {pairs,declaration,contextAt,isComment,stripComment,fileDirective,lineKind,normalize}=require('./parser');
const {sets,propertyName,classes,commands,options,className}=require('./catalog');
const fs=require('fs');const path=require('path');
function editDistance(a,b){
  a=normalize(a);b=normalize(b);let prior=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,prior[j]+1,prior[j-1]+(a[i-1]===b[j-1]?0:1));prior=next;
  }return prior[b.length];
}
function nearest(key,choices){
 let found=null,score=Infinity;
 for(const candidate of choices){const d=editDistance(key,candidate);if(d<score){score=d;found=candidate;}}
 return score<=(key.length<=4?1:2)?found:null;
}
function checkText(text,filename='',options={}){
 const lines=text.split(/\r?\n/),issues=[],seen=new Map();
 const add=(line,start,length,message,level='warning',replacement)=>issues.push({line,start:Math.max(0,start),length:Math.max(1,length),message,level,replacement});
 for(let i=0;i<lines.length;i++){
  const original=lines[i],code=stripComment(original),trim=code.trim();if(!trim||isComment(original))continue;
  const dec=declaration(code);
  if(dec){
    const key=normalize(dec.full);
    if(dec.action==='new'){
      if(seen.has(key))add(i,dec.start,dec.length,`O objeto ${dec.full} já foi declarado neste arquivo na linha ${seen.get(key)+1}. Nomes não diferenciam maiúsculas/minúsculas.`);
      else seen.set(key,i);
    }
    if(!className(dec.type)){
      const fix=nearest(dec.type,Object.keys(classes));
      if(fix)add(i,dec.start,dec.type.length,`Classe '${dec.type}' não reconhecida. Você quis dizer '${fix}'?`,'warning',fix);
    }
  }
  if(lineKind(code)==='continuation'&&!contextAt(lines,i).type)add(i,code.indexOf('~')>=0?code.indexOf('~'):0,1,'Continuação sem declaração New/Edit anterior reconhecida.');
  // Propriedade em linha isolada após New/~ é frequentemente um ~ omitido.
  if(/^\s*[%a-z_][\w%]*\s*=/i.test(code)&&lineKind(code)==='command'){
    let j=i-1;while(j>=0&&!stripComment(lines[j]).trim())j--;
    if(j>=0&&['declaration','continuation'].includes(lineKind(lines[j])))
      add(i,code.search(/\S/),Math.max(1,code.trim().split('=')[0].length),'Possível continuação sem ~. Em OpenDSS, escreva ~ antes de propriedades em nova linha.','information');
  }
  const ctx=contextAt(lines,i);
  // Catálogo parcial: apenas erros de grafia com forte similaridade são avisos.
  if((dec||lineKind(code)==='continuation')&&ctx.type&&sets[ctx.type]){
    const allowed=sets[ctx.type].map(normalize),occurrences=new Set();
    for(const p of pairs(code)){
      const key=normalize(p.name);
      if(occurrences.has(key))add(i,p.start,p.length,`A propriedade '${p.name}' aparece mais de uma vez nesta mesma linha.`,'information');
      occurrences.add(key);
      if(key==='object')continue;
      if(allowed.includes(key))continue;
      // Se a propriedade é conhecida em outra classe, não assumir que está errada: há
      // diferenças de versão e herança de propriedades no OpenDSS.
      if(propertyName(key))continue;
      const fix=nearest(key,allowed);
      if(fix)add(i,p.start,p.length,`Possível erro de digitação '${p.name}' em ${ctx.type}. Sugestão: '${fix}'.`,'warning',fix);
      else if(options.unknownProperties==='information')add(i,p.start,p.length,`'${p.name}' não consta no catálogo parcial de ${ctx.type}; pode ser válido na sua versão do OpenDSS.`,'information');
    }
  }
  const head=trim.match(/^([a-z][\w]*)\b/i);
  if(head && !dec && !/^~/.test(trim) && !/^more\b/i.test(trim)){
    const k=normalize(head[1]);
    const known=Object.keys(commands).some(v=>normalize(v)===k)||k==='?'||k==='cd';
    if(!known){const fix=nearest(k,Object.keys(commands));if(fix)add(i,code.toLowerCase().indexOf(k),head[1].length,`Comando possivelmente incorreto '${head[1]}'. Você quis dizer '${fix}'?`,'warning',fix);}
  }
  const f=fileDirective(code);
  if(f&&filename&&options.checkPaths!==false && !/[*?${}()]/.test(f.value)){
    const target=path.isAbsolute(f.value)?f.value:path.resolve(path.dirname(filename),f.value);
    if(!fs.existsSync(target)){
      add(i,f.start,f.length,`Arquivo não localizado relativo a este .dss: '${f.value}'. O diretório efetivo também depende de Compile/Redirect; confira o contexto.`, 'information');
    }
  }
 }
 return issues;
}
module.exports={checkText,editDistance,nearest};
