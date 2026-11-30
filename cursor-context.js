'use strict';
// Contexto sintático do cursor. A distinção entre propriedade e valor é feita
// fora de aspas e coleções: espaços dentro de [...] NÃO terminam a propriedade.
const {pairs,stripComment,normalize}=require('./parser');
const OPEN={'[':']','(':')','{':'}'};
function scanDelimited(text){
  const expected=[],open=text[0];let quote=null;
  if(open==='"'||open==="'"){
    for(let i=1;i<text.length;i++)if(text[i]===open)return {complete:true,end:i+1};
    return {complete:false,end:text.length};
  }
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quote){if(ch===quote)quote=null;continue;}
    if(ch==='"'||ch==="'"){quote=ch;continue;}
    if(OPEN[ch])expected.push(OPEN[ch]);
    else if(expected.length&&expected.at(-1)===ch){expected.pop();if(!expected.length)return {complete:true,end:i+1};}
  }
  return {complete:false,end:text.length};
}
function trailingToken(body){return body.match(/(?:^|[\s,|])([^\s,|\[\]{}()"']*)$/)?.[1]||'';}
function afterValue(rest,full){
  if(rest==='')return {state:'finished',value:full};
  if(/^\s+$/.test(rest))return {state:'ready',value:full};
  const partial=rest.match(/^\s+([%a-z_][\w%]*)$/i);
  if(partial)return {state:'next-property',prefix:partial[1],value:full};
  return {state:'unfinished',value:full};
}
function valueState(raw){
  const value=raw.trimStart();
  if(!value)return {state:'empty',value:'',prefix:''};
  const first=value[0];
  if(OPEN[first]||first==='"'||first==="'"){
    const check=scanDelimited(value);
    if(!check.complete)return {state:'collection',value,token:trailingToken(value.slice(1)),first,closed:false};
    return afterValue(value.slice(check.end),value);
  }
  const scalar=/^([^\s,]+)(.*)$/s.exec(value);
  if(!scalar)return {state:'empty',value:'',prefix:''};
  if(scalar[2]==='')return {state:'scalar',value,prefix:scalar[1]};
  if(/^[\s,]+$/.test(scalar[2]))return {state:'ready',value};
  const partial=scalar[2].match(/^[\s,]+([%a-z_][\w%]*)$/i);
  if(partial)return {state:'next-property',value,prefix:partial[1]};
  return {state:'unfinished',value};
}
function analyzeAssignment(linePrefix){
  const code=stripComment(linePrefix),props=pairs(code),last=props.at(-1);
  if(!last)return {state:'ready',property:null,prefix:'',props:[]};
  const detail=valueState(code.slice(last.valueStart));
  return {...detail,property:normalize(last.name),props};
}
// Preferências de IntelliSense; NÃO restrições de posição. Na EPRI, a ordem
// de parâmetros é relevante principalmente quando há entradas posicionais;
// nomes explícitos permitem escolher a ordem. No trafo, 'windings' deve vir
// antes de dados de enrolamentos porque inicializa a estrutura.
const preferred={
  Transformer:['phases','windings','buses','conns','kvs','kvas','%rs','xhl','xht','xlt','taps','wdg','bus','conn','kv','kva','tap','xscarray'],
  AutoTrans:['phases','windings','buses','conns','kvs','kvas','%rs','xhl','wdg','bus','conn','kv','kva'],
  Line:['bus1','bus2','phases','linecode','length','units','r1','x1','r0','x0','c1','c0','normamps','emergamps'],
  LineCode:['nphases','units','r1','x1','r0','x0','c1','c0','normamps','emergamps'],
  Load:['bus1','phases','conn','kv','kw','kvar','pf','model','daily','yearly','duty'],
  Generator:['bus1','phases','conn','kv','kw','kvar','pf','kva','model','vpu','maxkvar','minkvar'],
  Circuit:['bus1','phases','basekv','pu','angle','frequency'],
  PVSystem:['bus1','phases','conn','kv','kva','pmpp','irradiance','pf','daily','yearly'],
  Storage:['bus1','phases','conn','kv','kva','kwrated','kwhrated','pctstored','state','daily'],
  Capacitor:['bus1','phases','kv','kvar','conn','numsteps'],
  LoadShape:['npts','interval','mult','hour','timearray'],
  Monitor:['element','terminal','mode'],
  EnergyMeter:['element','terminal']
};
const setPreferred=['mode','controlmode','voltagebases','defaultbasefrequency','maxiterations','maxcontroliter','loadmult','genmult'];
function usedProperties(lines,lineNumber,column,ctx){
  let start=ctx?.origin??lineNumber;
  if(start<0||start>lineNumber)start=lineNumber;
  const used=[];
  for(let i=start;i<=lineNumber;i++){
    const code=i===lineNumber?lines[i].slice(0,column):lines[i];
    for(const p of pairs(code))used.push(normalize(p.name));
  }
  return used;
}
function rankProperties(props,klass,used=[]){
  const individual=['Transformer','AutoTrans'].includes(klass)&&used.includes('wdg')&&!used.includes('buses');
  const order=klass==='Set'?setPreferred:(individual?['bus','conn','kv','kva','tap','%r','wdg','xhl','xht','xlt']:(preferred[klass]||[]));
  // Na forma wdg=, cada novo enrolamento possui seu próprio conjunto de propriedades.
  const index=used.lastIndexOf('wdg');
  const localUsed=individual?used.slice(index+1):used;
  const visited=new Set(localUsed.map(normalize));
  const base=[...props].map((p,index)=>({p,index,key:normalize(p)}));
  base.sort((a,b)=>{
    const ia=order.indexOf(a.key),ib=order.indexOf(b.key);
    const ra=(visited.has(a.key)?1000:0)+(ia===-1?300+a.index:ia);
    const rb=(visited.has(b.key)?1000:0)+(ib===-1?300+b.index:ib);
    return ra-rb||a.index-b.index;
  });
  return base.map(({p})=>p);
}
function windingCount(lines,lineNumber,ctx){
  const from=Math.max(0,ctx?.origin??lineNumber);
  for(let i=lineNumber;i>=from;i--){
    const matching=pairs(lines[i]).find(p=>normalize(p.name)==='windings');
    if(matching){const n=Number(matching.value);return Number.isInteger(n)&&n>=2&&n<=6?n:2;}
  }
  return 2;
}
const arrayProperties=new Set(['buses','conns','kvs','kvas','taps','%rs','xscarray','rmatrix','xmatrix','cmatrix','mult','voltagebases','timearray','zipv','states','ratings']);
function arraySnippet(key,klass,count=2){
  const k=normalize(key);
  if(!arrayProperties.has(k))return null;
  const n=Math.max(2,Math.min(6,count));
  const defaults={buses:['B1','B2','B3','B4','B5','B6'],conns:['wye','delta','wye','wye','wye','wye'],kvs:['13.8','230','115','13.8','13.8','13.8'],kvas:['10000','10000','10000','10000','10000','10000'],'%rs':['0.2','0.2','0.2','0.2','0.2','0.2'],taps:['1.0','1.0','1.0','1.0','1.0','1.0'],xscarray:['5','8','6'],voltagebases:['13.8','115','230'],mult:['1','1'],timearray:['0','1'],zipv:['1','0','0','0','0','0','0']};
  if(['buses','conns','kvs','kvas','%rs','taps'].includes(k)&&['Transformer','AutoTrans'].includes(klass)){
    return '['+Array.from({length:n},(_,i)=>'${'+(i+1)+':'+(defaults[k]?.[i]||'0')+'}').join(' ')+']';
  }
  if(k==='xscarray'){
    const size=n*(n-1)/2;
    return '['+Array.from({length:size},(_,i)=>'${'+(i+1)+':'+(defaults[k]?.[i]||'5')+'}').join(' ')+']';
  }
  // Matrizes: não presumir quantas fases nem preencher uma matriz incorreta.
  if(['rmatrix','xmatrix','cmatrix'].includes(k))return '[${1:1 0 | 0 1}]';
  if(k==='zipv')return '[${1:1 0 0 0 0 0 0}]';
  const ds=defaults[k]||['1','1'];
  return '['+ds.map((d,i)=>'${'+(i+1)+':'+d+'}').join(' ')+']';
}
module.exports={analyzeAssignment,valueState,scanDelimited,usedProperties,rankProperties,windingCount,arraySnippet,preferred};
