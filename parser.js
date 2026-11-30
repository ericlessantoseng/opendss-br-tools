'use strict';
const {className} = require('./catalog');

// A sintaxe OpenDSS ignora maiúsculas/minúsculas para comandos, classes e nomes.
// Caminhos de arquivos NÃO são normalizados: o sistema de arquivos pode diferenciar caixa.
const normalize = s => String(s || '').toLowerCase();
const isComment = s => /^\s*(?:!|\/\/)/.test(s);

function stripComment(line) {
  let quote = null;
  for (let i=0; i<line.length; i++) {
    const ch=line[i];
    if(quote){if(ch===quote)quote=null;continue;}
    if(ch==='"'||ch==="'"){quote=ch;continue;}
    if(ch==='!' || (ch==='/'&&line[i+1]==='/'))return line.slice(0,i);
  }
  return line;
}
function masked(line){ // substitui conteúdo entre aspas/delimitadores para detectar propriedades no nível externo
  let quote=null, stack=[], out='';
  const opens={'[':']','(':')','{':'}'};
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(quote){if(c===quote)quote=null;out+=' ';continue;}
    if(c==='"'||c==="'"){quote=c;out+=' ';continue;}
    if(opens[c]){stack.push(opens[c]);out+=' ';continue;}
    if(stack.length&&c===stack[stack.length-1]){stack.pop();out+=' ';continue;}
    out+=stack.length?' ':c;
  }
  return out;
}
function pairs(line){
  const code=stripComment(line), visible=masked(code), out=[];
  const re=/(?:^|[\s,~])([%a-z_][\w%]*)\s*=/gi;let m;
  while((m=re.exec(visible))){
    const start=m.index+m[0].indexOf(m[1]);
    const after=m.index+m[0].length;
    out.push({name:code.slice(start,start+m[1].length),start,length:m[1].length,valueStart:after,value:undefined});
  }
  for(let j=0;j<out.length;j++){
    const end=j+1<out.length?out[j+1].start:code.length;
    out[j].valueEnd=end;
    out[j].value=code.slice(out[j].valueStart,end).trim();
  }
  return out;
}
function declaration(line){
  const code=stripComment(line);
  const m=code.match(/^\s*(new|edit)\s+(?:object\s*=\s*)?([a-z][\w]*)\.([^\s,]+)/i);
  if(!m)return null;
  const type=className(m[2])||m[2];
  const start=code.toLowerCase().indexOf((m[2]+'.'+m[3]).toLowerCase());
  return {action:m[1].toLowerCase(),type,name:m[3],full:m[2]+'.'+m[3],start,length:m[2].length+m[3].length+1};
}
function lineKind(line){
  const code=stripComment(line).trim();
  if(!code)return 'blank';
  if(code.startsWith('~')||/^more(?:\s|$)/i.test(code))return 'continuation';
  if(/^\s*(?:new|edit)\b/i.test(code))return 'declaration';
  return 'command';
}
function contextAt(lines,index){
  let type=null,name=null,origin=-1;
  for(let i=0;i<=index&&i<lines.length;i++){
    const line=stripComment(lines[i]||'');const kind=lineKind(line);
    if(kind==='blank')continue;
    if(kind==='declaration'){
      const d=declaration(line);
      if(d){type=d.type;name=d.name;origin=i;continue;}
      type=null;name=null;origin=-1;continue;
    }
    if(kind==='continuation')continue;
    type=null;name=null;origin=-1;
  }
  return {type,name,origin};
}
function firstCommand(line){
  return stripComment(line).trim().match(/^([a-z?][\w]*)\b/i)?.[1]||null;
}
function objectReferences(lines){
  const map=new Map();lines.forEach((line,i)=>{
    const d=declaration(line);if(d&&d.action==='new')map.set(normalize(d.full),i);
  });return map;
}
function fileDirective(line){
  const m=stripComment(line).match(/^\s*(redirect|compile)\s+(.+?)\s*$/i);
  if(!m)return null;
  const raw=m[2].trim();const quoted=/^(?:"([^"]*)"|'([^']*)')$/.exec(raw);
  const parenthesized=/^\((.*)\)$/.exec(raw);
  const inner=parenthesized?parenthesized[1].trim():raw;
  const nestedQuote=/^(?:"([^"]*)"|'([^']*)')$/.exec(inner);
  const value=quoted?(quoted[1]??quoted[2]):nestedQuote?(nestedQuote[1]??nestedQuote[2]):inner;
  return {command:m[1],value,start:line.indexOf(raw),length:raw.length,quoted:!!quoted};
}
module.exports={stripComment,masked,pairs,declaration,contextAt,isComment,firstCommand,lineKind,objectReferences,fileDirective,normalize};
