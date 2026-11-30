'use strict';
const {commands,classes,common,sets,options,values,modelDescriptions,refs,canonicalProperty}=require('./catalog');
const {stripComment,isComment,contextAt,normalize}=require('./parser');
const {analyzeAssignment,rankProperties,usedProperties,windingCount,arraySnippet}=require('./cursor-context');
function valueItems(key,ctxType){
 let list=values[key]||[];
 if(key==='conns')list=['wye','delta'];
 if(key==='model'&&ctxType==='Load')list=['1','2','3','4','5','6','7','8'];
 if(key==='model'&&ctxType==='Generator')list=['1','2','3','4','5','6','7'];
 return list.map(v=>({label:String(v),insert:String(v),description:(modelDescriptions[ctxType]||{})[v]||explainValue(key,v),kind:'value'}));
}
function explainValue(key,value){
 const desc={wye:'Ligação em estrela (Y).',delta:'Ligação em triângulo (Δ).',yes:'Habilita a opção.',no:'Desabilita a opção.',km:'Quilômetros.',m:'Metros.',mi:'Milhas.',snapshot:'Fluxo de potência de um instante.',daily:'Simulação com variação diária.',yearly:'Simulação com variação anual.',static:'Executa controles de forma estática.',time:'Controles com temporização.',off:'Desliga controles automáticos.'};
 return desc[String(value).toLowerCase()]||`Valor aceito para ${key} no catálogo parcial da extensão; confirme na ajuda do motor instalado.`;
}
function suggestProperties(klass,ctx,lines,lineNumber,column){
 const used=usedProperties(lines,lineNumber,column,ctx);
 const props=klass==='Set'?options:(sets[klass]||[]);
 const ordered=rankProperties(props,klass,used);
 const count=windingCount(lines,lineNumber,ctx);
 return ordered.map((key,i)=>{
   const canon=canonicalProperty(key),arr=arraySnippet(key,klass,count);
   const rank=String(i).padStart(4,'0');
   return {label:canon+'=',insert:arr?canon+'='+arr:canon+'=',snippet:!!arr,description:common[normalize(key)]||(klass==='Set'?'Opção global do OpenDSS.':'Propriedade disponível no catálogo.'),kind:'property',key:normalize(key),sort:rank,example:arr?canon+'=[…]':undefined};
 });
}
function suggestions(lines,lineNumber,column){
 const line=lines[lineNumber]||'',before=line.slice(0,column),code=stripComment(before),ctx=contextAt(lines,lineNumber);
 if(isComment(line)||before.length>stripComment(line).length)return {type:'none',items:[],ctx};
 if(/^\s*(?:redirect|compile)\s+/i.test(code))return {type:'file',items:[],ctx};
 const trim=code.trimStart();
 // Sugerir classes após New/Edit, inclusive se não houver capitalização padronizada.
 if(/^\s*(new|edit)\s+(?:object\s*=\s*)?[a-z_]*$/i.test(code)){
   return {type:'class',items:Object.entries(classes).map(([key,description])=>({label:key,insert:key+'.${1:Nome}',description,kind:'class',snippet:true})),ctx};
 }
 if(/^\s*(?:new|edit)\s+[a-z][\w]*\.[^\s]*$/i.test(code))return {type:'object-name',items:[],ctx};
 const setMode=/^\s*set\s+/i.test(code);
 const propertyContext=setMode||/^\s*(?:new|edit)\s+(?:object\s*=\s*)?[\w]+\.[^\s]+\s+/i.test(code)||/^\s*(?:~\s*|more\s+)/i.test(code);
 if(propertyContext&&(ctx.type||setMode)){
   const assignment=analyzeAssignment(code),klass=setMode?'Set':ctx.type,key=assignment.property;
   // Não sugerir a PRÓXIMA propriedade enquanto a atual estiver vazia/incompleta.
   if(['empty','scalar','collection','finished','unfinished'].includes(assignment.state)&&key){
     if(assignment.state==='collection'){
       // Vetores: espaço é separador de VALORES, não separador de PROPRIEDADES.
       if(key==='conns')return {type:'array-value',items:valueItems('conns',klass),ctx,property:key};
       if(['buses'].includes(key))return {type:'array-reference',refClass:'bus',items:[],ctx,property:key};
       return {type:'waiting-value',items:[],ctx,property:key};
     }
     if(values[key])return {type:'value',items:valueItems(key,klass),ctx,property:key};
     if(refs[key]!==undefined)return {type:'reference',refClass:refs[key],items:[],ctx,property:key};
     if(['bus','bus1','bus2'].includes(key))return {type:'reference',refClass:'bus',items:[],ctx,property:key};
     return {type:'waiting-value',items:[],ctx,property:key};
   }
   return {type:'property',items:suggestProperties(klass,ctx,lines,lineNumber,column),ctx,prefix:assignment.prefix||''};
 }
 if(!/^\s*~/.test(code))return {type:'command',items:Object.entries(commands).map(([key,description])=>({label:key,insert:key+' ',description,kind:'command'})),ctx};
 return {type:'none',items:[],ctx};
}
function lastValueProperty(code){const a=analyzeAssignment(code);return ['empty','scalar','collection','finished','unfinished'].includes(a.state)&&a.property?{name:a.property,value:a.value}:null;}
module.exports={suggestions,lastValueProperty,explainValue};
