'use strict';
// Complemento didático: descrições em português, código sempre na sintaxe do OpenDSS.
const {normalize}=require('./parser');
const help={
 command:{
  new:{example:'New Line.L1 bus1=B1 bus2=B2'},
  edit:{example:'Edit Load.C1 kW=1200'},
  redirect:{example:'Redirect "Componentes/02_Linhas.dss"'},
  compile:{example:'Compile "C:/Projeto/Master.dss"'},
  set:{example:'Set Mode=Snapshot'},
  solve:{example:'Solve'},
  calcvoltagebases:{example:'CalcVoltageBases'},
  enable:{example:'Enable Line.L1'},
  disable:{example:'Disable Line.L1'},
  more:{example:'~ bus1=B1 bus2=B2'},
  buscoords:{example:'BusCoords "Coordenadas.csv"'}
 },
 class:{
  transformer:{example:'New Transformer.T1 phases=3 windings=2 XHL=5'},
  line:{example:'New Line.L1 bus1=B1 bus2=B2 length=1 units=km'},
  linecode:{example:'New LineCode.LC1 nphases=3 r1=0.1 x1=0.2'},
  load:{example:'New Load.C1 bus1=B1 kV=13.8 kW=1000 kvar=500'},
  generator:{example:'New Generator.G1 bus1=B1 kV=13.8 kW=1000 kvar=0'},
  pvsystem:{example:'New PVSystem.FV1 bus1=B1 kV=13.8 kVA=1500 Pmpp=1200'},
  loadshape:{example:'New LoadShape.Curva npts=3 interval=1 mult=[0.6 1 0.8]'},
  vsource:{example:'New Vsource.Fonte bus1=B1 basekV=13.8 pu=1.0'}
 },
 prop:{
  bus1:{example:'bus1=B1.1.2.3',tip:'Os números depois do ponto indicam nós da barra; a parte anterior ao ponto é o nome da barra.'},
  bus2:{example:'bus2=B2.1.2.3'},
  bus:{example:'bus=B1'},
  buses:{example:'buses=[B1 B2]'},
  phases:{example:'phases=3'},
  basekv:{example:'basekV=13.8'},
  kv:{example:'kV=13.8',tip:'Para elementos trifásicos, consulte se a classe espera tensão entre fases ou fase-neutro.'},
  kvs:{example:'kVs=[13.8 230]'},
  kva:{example:'kVA=10000'},
  kvas:{example:'kVAs=[10000 10000]'},
  kw:{example:'kW=1000'},
  kvar:{example:'kvar=500'},
  r1:{example:'r1=0.1',tip:'Em Line, a unidade é por unidade de comprimento, conforme units.'},
  x1:{example:'x1=0.2',tip:'Em Line, a unidade é por unidade de comprimento, conforme units.'},
  r0:{example:'r0=0.2'},x0:{example:'x0=0.4'},
  c1:{example:'c1=3.4',tip:'Em Line, é expressa em nF por unidade de comprimento.'},
  c0:{example:'c0=1.6'},
  length:{example:'length=2.5'},units:{example:'units=km'},
  xhl:{example:'XHL=5',tip:'Porcentagem na base do transformador; não é o valor em pu.'},
  xht:{example:'XHT=8'},xlt:{example:'XLT=6'},
  '%rs':{example:'%Rs=[0.2 0.2]',tip:'Lista de resistências percentuais dos enrolamentos.'},
  conn:{example:'conn=wye',tip:'wye corresponde a estrela; delta a triângulo.'},
  conns:{example:'conns=[wye delta]'},
  windings:{example:'windings=2'},wdg:{example:'wdg=1'},
  model:{example:'model=1',tip:'A interpretação do número muda conforme a classe (Load, Generator etc.).'},
  linecode:{example:'linecode=LC1'},
  daily:{example:'daily=PerfilDia'},
  yearly:{example:'yearly=PerfilAno'},
  mode:{example:'Set Mode=Snapshot'},
  controlmode:{example:'Set ControlMode=Static'},
  voltagebases:{example:'Set VoltageBases=[13.8,115,230]'},
  normamps:{example:'normamps=200'},
  emergamps:{example:'emergamps=250'},
  maxiterations:{example:'Set MaxIterations=50'},
  loadmult:{example:'Set LoadMult=1.08'},
  enabled:{example:'enabled=yes'},
  'kvarmax':{example:'kvarMax=500'},
  'maxkvar':{example:'Maxkvar=300'},
  'minkvar':{example:'Minkvar=-300'},
  'pmpp':{example:'Pmpp=1200'},
  npts:{example:'npts=24'},interval:{example:'interval=1'},
  mult:{example:'mult=[0.6 0.8 1.0]'},
  element:{example:'element=Line.L1'},
  terminal:{example:'terminal=1'},
  pctstored:{example:'%stored=70'},
  like:{example:'like=LinhaModelo'},
  xscarray:{example:'XSCArray=[5 8 6]'},
  tap:{example:'tap=1.0'},
  pf:{example:'pf=0.92'}
 }
};
function helpFor(kind,name){return help[kind]?.[normalize(name)]||{};}
function documentationFor(prop,klass,common,sets){
  const key=normalize(prop),details=helpFor('prop',key);
  const given=common[key]||'Propriedade OpenDSS; consulte a referência oficial para a versão instalada.';
  const supported=!!(klass&&sets[klass]?.some(p=>normalize(p)===key));
  const qualification=klass?`\n\n**Classe atual:** ${klass}. ${supported?'Catalogada para esta classe.':'A compatibilidade com esta classe não foi verificada no catálogo parcial.'}`:'';
  return {description:given+qualification+(details.tip?'\n\n**Atenção:** '+details.tip:''),example:details.example};
}
module.exports={helpFor,documentationFor};

// Descrições longas para o painel expansível de detalhes e comando de ajuda.
// Documentação complementar, não substitui o comando Help do motor.
const extended={
  phases:{meaning:'Indica a quantidade de fases elétricas do elemento.',usage:'Em linhas, cargas, fontes e transformadores, normalmente usa-se 1, 2 ou 3, conforme o modelo. Em Transformer, a configuração padrão é trifásica.',example:'phases=3',note:'O número de fases não determina sozinho quais nós serão conectados. Confira também bus1, bus2 ou buses.',url:'https://opendss.epri.com/Properties16.html'},
  windings:{meaning:'Define o número de enrolamentos de um transformador.',usage:'Use antes de definir as informações dos enrolamentos. A configuração dessa propriedade organiza os terminais e pode reinicializar dados de enrolamentos já informados.',example:'New Transformer.T1 phases=3 windings=2',note:'Depois escolha entre (a) wdg=1, bus=, conn=, kV= e kVA= para cada enrolamento ou (b) buses=[...], conns=[...], kVs=[...], kVAs=[...].',url:'https://opendss.epri.com/Properties16.html'},
  wdg:{meaning:'Seleciona qual enrolamento do transformador será configurado pelas próximas propriedades individuais.',usage:'Para dois enrolamentos, use wdg=1 e depois wdg=2, definindo bus, conn, kV, kVA e outras propriedades quando necessário.',example:'~ wdg=1 bus=B1 conn=wye kV=13.8 kVA=10000',note:'Quando usar as propriedades plurais (buses, conns, kVs, kVAs), geralmente não precisa selecionar wdg.',url:'https://opendss.epri.com/Properties16.html'},
  buses:{meaning:'Lista de nomes de barras às quais os enrolamentos estão conectados.',usage:'Cada posição corresponde ao respectivo enrolamento. Por exemplo, os valores entre colchetes podem ser separados por espaços.',example:'buses=[B1 B2]',note:'Espaços dentro de colchetes pertencem à lista de barras; não iniciam um novo comando ou propriedade.',url:'https://opendss.epri.com/Properties16.html'},
  conns:{meaning:'Lista dos tipos de ligação elétrica dos enrolamentos do transformador.',usage:'Os valores correspondem aos enrolamentos na ordem declarada: wye = estrela; delta = triângulo.',example:'conns=[wye delta]',note:'Cada valor ocupa uma posição da lista. O número de entradas deve corresponder aos enrolamentos previstos.',url:'https://opendss.epri.com/Properties16.html'},
  kvs:{meaning:'Lista das tensões nominais dos enrolamentos, em kV.',usage:'As posições seguem a numeração dos enrolamentos. Em transformadores trifásicos, normalmente representam tensões nominais entre fases.',example:'kVs=[13.8 230]',note:'Não confundir com kV=, que é aplicado ao enrolamento ativo no modo wdg.',url:'https://opendss.epri.com/Properties16.html'},
  kvas:{meaning:'Lista das potências nominais de cada enrolamento do transformador, em kVA.',usage:'Use uma potência para cada enrolamento, na mesma ordem declarada em buses e kVs.',example:'kVAs=[10000 10000]',note:'São valores em kVA, e não MVA; converta unidades conforme seus dados de entrada.',url:'https://opendss.epri.com/Properties16.html'},
  xhl:{meaning:'Reatância percentual de dispersão entre os enrolamentos 1 e 2 do transformador.',usage:'O valor é expresso em porcentagem da base nominal do transformador. No modelo de dois enrolamentos, representa a reatância entre alta e baixa.',example:'XHL=5.0',note:'Um valor em pu no sistema deve ser convertido corretamente para porcentagem na base nominal do transformador; não insira 0,05 como se fosse 5%.',url:'https://opendss.epri.com/Properties16.html'},
  '%rs':{meaning:'Lista das resistências percentuais dos enrolamentos do transformador.',usage:'Cada entrada corresponde a um enrolamento. Para dois enrolamentos, pode haver dois valores separados por espaços.',example:'%Rs=[0.2 0.2]',note:'Não confundir resistência total do equivalente com a resistência percentual de cada enrolamento.',url:'https://opendss.epri.com/Properties16.html'},
  bus1:{meaning:'Barra elétrica do primeiro terminal do elemento.',usage:'Informe o nome da barra. Opcionalmente, inclua a numeração dos nós elétricos após pontos.',example:'bus1=B1.1.2.3',note:'O OpenDSS cria barras implicitamente a partir das conexões. Erros de digitação podem criar uma barra inesperada.'},
  bus2:{meaning:'Barra elétrica do segundo terminal de uma linha ou outro elemento com dois terminais.',usage:'Indique uma barra de destino, incluindo os nós caso necessário.',example:'bus2=B2.1.2.3',note:'Em uma linha, bus1 e bus2 identificam os terminais; fases e nós devem ser compatíveis.'},
  conn:{meaning:'Define a ligação elétrica do elemento ou do enrolamento ativo.',usage:'Para transformadores, use wye para estrela e delta para triângulo. Em outras classes, confira as opções válidas.',example:'conn=wye',note:'No transformador, conn= atua sobre o enrolamento selecionado por wdg.'},
  kv:{meaning:'Tensão nominal em quilovolts.',usage:'Dependendo da classe e do número de fases, pode ser tensão entre fases ou fase-neutro. Para transformadores trifásicos, é a tensão entre fases do enrolamento ativo.',example:'kV=13.8',note:'A unidade é kV, não volts. Compare com a tensão nominal da barra.'},
  rmatrix:{meaning:'Matriz de resistências da linha, normalmente em ohms por unidade de comprimento.',usage:'Informe os valores de uma matriz conforme as fases; algumas formas usam o caractere | como separador de linhas.',example:'Rmatrix=[0.4 | 0.1 0.4 | 0.1 0.1 0.4]',note:'O separador | e os espaços são dados da matriz: não indicam novas propriedades.'},
  mult:{meaning:'Vetor de multiplicadores associado a uma curva (por exemplo LoadShape).',usage:'Forneça npts valores, se intervalos regulares estiverem definidos. Também pode carregar a série de um arquivo conforme a sintaxe suportada.',example:'mult=[0.6 0.8 1.0]',note:'Dentro de colchetes, espaços e vírgulas podem separar entradas da lista. Ajuste npts ao número de pontos.'},
  voltagebases:{meaning:'Bases de tensão em kV (entre fases) para o cálculo das bases por barra.',usage:'Informe a lista das bases de tensão previstas e depois use CalcVoltageBases.',example:'Set VoltageBases=[13.8 115 230]',note:'Os espaços dentro de [...] separam os valores da lista, não novos parâmetros.'},
  kw:{meaning:'Potência ativa especificada em quilowatts.',usage:'Nas classes Load e Generator, informe o valor de potência ativa apropriado.',example:'kW=1000',note:'Para converter MW para kW, multiplique por 1000.'},
  kvar:{meaning:'Potência reativa especificada em kvar.',usage:'Em Load, define a demanda reativa; em Generator, pode indicar produção ou absorção conforme sinais e modo.',example:'kvar=500',note:'Para converter MVAr para kvar, multiplique por 1000.'},
  linecode:{meaning:'Nome de um conjunto reutilizável de parâmetros de linhas.',usage:'Defina previamente o objeto LineCode e referencie seu nome numa Line.',example:'linecode=LC1',note:'A extensão pode sugerir objetos LineCode já identificados no projeto.'},
  model:{meaning:'Modelo matemático utilizado para representar o elemento.',usage:'Os valores numéricos e seus significados variam entre classes como Load e Generator.',example:'model=1',note:'Selecione o modelo com base no tipo de componente. Model=3 numa carga não equivale necessariamente a Model=3 num gerador.'}
};
function richDocumentation(prop,klass,commonProps,setsByClass){
 const key=normalize(String(prop).replace(/=$/,''));
 const entry=extended[key];
 const original=documentationFor(key,klass,commonProps,setsByClass);
 const title=key==='%rs'?'%Rs':String(prop).replace(/=$/,'');
 const sections=[`### ${title}`];
 sections.push('**O que significa**',entry?.meaning||original.description.split('\n\n')[0]);
 if(entry?.usage)sections.push('**Como preencher**',entry.usage);
 if(klass)sections.push('**Contexto atual:** `'+klass+'`. Consulte a lista de propriedades da classe no motor instalado.');
 const example=entry?.example||original.example;
 if(example)sections.push('**Exemplo em OpenDSS**','```text\n'+example+'\n```');
 if(entry?.note)sections.push('**Cuidados**',entry.note);
 if(entry?.url)sections.push(`[Consultar documentação oficial da EPRI](${entry.url})`);
 sections.push('---','_Os nomes dos comandos permanecem na sintaxe original do OpenDSS. Esta ajuda é complementar ao comando `Help` do mecanismo instalado._');
 return sections.join('\n\n');
}
module.exports.richDocumentation=richDocumentation;
