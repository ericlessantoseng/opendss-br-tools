'use strict';
const {lineKind}=require('./parser');
// Apenas indentação de continuações. Nunca altera caixa, valores, comandos, espaçamentos internos ou comentários.
function formatDss(text,opts={}){
  const eol=text.includes('\r\n')?'\r\n':'\n',lines=text.split(/\r?\n/),indent=opts.indentContinuation===false?'':(opts.indent||'    ');
  let inObject=false;
  return lines.map(line=>{
    const kind=lineKind(line);
    if(kind==='blank')return line;
    if(kind==='declaration'){inObject=true;return line;}
    if(kind==='continuation'){
      if(!inObject)return line;
      return indent+line.trimStart();
    }
    if(kind==='command')inObject=false;
    return line;
  }).join(eol);
}
module.exports={formatDss};
