'use strict';
// Catálogo inicial em português. OpenDSS permite propriedades adicionais por versão.
const commands = {
 New:'Cria um elemento novo no circuito (ex.: New Line.L1).', Edit:'Altera propriedades de um elemento já existente.', More:'Continua a edição do último objeto. A linha iniciada com ~ tem a mesma função.', Set:'Configura uma opção global da solução ou do circuito.', Solve:'Executa a solução do circuito com as opções atuais.', Clear:'Remove o circuito e os objetos atualmente carregados.', Redirect:'Lê e executa os comandos de um arquivo DSS auxiliar, sem necessariamente reinicializar o circuito.', Compile:'Carrega um arquivo DSS e redefine o diretório de trabalho para o arquivo compilado.', Enable:'Habilita um elemento do circuito.', Disable:'Desabilita um elemento sem apagar sua definição.', Select:'Seleciona um elemento para operações posteriores.', BatchEdit:'Altera propriedades de um conjunto de objetos.', CalcVoltageBases:'Calcula as bases de tensão a partir de VoltageBases.', Show:'Gera um relatório legível do estado e dos resultados.', Export:'Exporta dados de resultados, geralmente em CSV.', Plot:'Gera gráficos pelo mecanismo OpenDSS.', Query:'Consulta uma propriedade; o atalho ? também pode ser usado.', Reset:'Reinicializa estados ou contadores conforme o objeto selecionado.', Sample:'Amostra medidores e monitores.', Save:'Grava dados ou comandos em arquivo.', Close:'Fecha saída/arquivos ou objetos conforme a opção.', Open:'Abre uma saída ou arquivo conforme a opção.', Help:'Exibe a ajuda dos comandos e propriedades disponíveis no mecanismo instalado.', About:'Mostra informações da versão do mecanismo OpenDSS.', Quit:'Encerra o processo do simulador.', SetBusXY:'Define coordenadas X e Y para uma barra.', BusCoords:'Carrega coordenadas das barras a partir de arquivo.', MakeBusList:'Reconstrói a lista de barras após alterações de topologia.', MakePosSeq:'Converte o circuito para representação de sequência positiva, quando aplicável.', Interpolate:'Interpola coordenadas de barras.', AlignFile:'Formata um arquivo DSS usando o mecanismo.', CD:'Altera o diretório de trabalho.', RedirectFile:'Carrega um arquivo, dependendo da versão do mecanismo.'
};
const classes = {
 Circuit:'Circuito principal e sua fonte inicial (equivalente de rede).', Vsource:'Fonte ideal/equivalente de tensão, normalmente usada na barra de referência.', Isource:'Fonte de corrente.', Line:'Linha ou trecho de rede; usa parâmetros por comprimento ou LineCode.', LineCode:'Conjunto reutilizável de parâmetros elétricos de uma linha.', LineGeometry:'Geometria física dos condutores.', LineSpacing:'Posição relativa de condutores de uma linha.', WireData:'Dados elétricos de condutor.', CNData:'Dados de cabo com neutro concêntrico.', TSData:'Dados de cabo blindado em fita.', Transformer:'Transformador de dois ou mais enrolamentos.', AutoTrans:'Autotransformador.', Load:'Carga elétrica; aceita modelos de potência, corrente ou impedância.', Generator:'Gerador convencional com modos de regulação conforme Model.', PVSystem:'Sistema fotovoltaico, com inversor e curva de eficiência.', Storage:'Sistema de armazenamento de energia elétrica.', StorageController:'Controle coordenado de unidades de armazenamento.', Capacitor:'Banco de capacitores.', Reactor:'Reator ou impedância série/paralela.', RegControl:'Controle automático de tensão e taps de transformador.', CapControl:'Controle automático de bancos de capacitores.', InvControl:'Controle avançado de inversores.', ExpControl:'Controle exponencial de recursos distribuídos, conforme versão.', Monitor:'Registra tensões, correntes ou potências de um elemento.', EnergyMeter:'Medidor de energia e perdas em um ramo do circuito.', Sensor:'Medidor com valores conhecidos para estimação.', LoadShape:'Multiplicadores de carga ou geração em função do tempo.', TShape:'Série temporal de temperatura.', PriceShape:'Série temporal de preços.', GrowthShape:'Curva de crescimento anual de carga.', XYCurve:'Curva XY para modelos e controles.', Spectrum:'Espectro harmônico.', Fault:'Representação de falta elétrica.', Relay:'Relé de proteção.', Fuse:'Fusível de proteção.', Recloser:'Religador automático.', SwtControl:'Controle de chave.', GICsource:'Fonte de corrente geomagneticamente induzida.', GICTransformer:'Modelo para efeitos geomagnéticos em transformadores.', UPFC:'Controlador de fluxo de potência.', VCCS:'Fonte de corrente controlada por tensão.', VSConverter:'Conversor de fonte de tensão.', DynamicExp:'Expressão dinâmica para modelos customizados.', ESPVLControl:'Controle de geração distribuída, dependendo da versão.'
};
const common={
 phases:'Número de fases do elemento.', bus1:'Nome da barra do primeiro terminal; pode incluir nós, como B1.1.2.3.', bus2:'Nome da barra do segundo terminal.', bus:'Barra conectada ao enrolamento ou ao terminal ativo.', buses:'Lista de barras de um elemento com múltiplos enrolamentos.', kv:'Tensão nominal em kV. Em elementos trifásicos, geralmente é tensão entre fases.', kva:'Potência aparente nominal, em kVA.', kw:'Potência ativa, em kW.', kvar:'Potência reativa, em kvar.', pf:'Fator de potência. Pode afetar kvar quando configurado.', conn:'Tipo de ligação: wye/estrela ou delta/triângulo.', conns:'Lista de conexões dos enrolamentos.', enabled:'Habilita ou desabilita o elemento (yes/no).', like:'Copia inicialmente as propriedades de outro elemento da mesma classe.', basefreq:'Frequência nominal do elemento, em Hz.', normamps:'Corrente nominal permanente permitida, em ampères.', emergamps:'Corrente de emergência permitida, em ampères.', daily:'Nome da curva LoadShape diária.', yearly:'Nome da curva LoadShape anual.', duty:'Nome da curva de serviço de curta duração.', spectrum:'Nome do espectro harmônico.', model:'Escolhe o modelo matemático do elemento; os valores mudam conforme a classe.', vpu:'Referência de tensão em pu, quando suportada.', angle:'Ângulo da fonte, em graus.', frequency:'Frequência elétrica, em hertz.', r1:'Resistência de sequência positiva por unidade de comprimento.', x1:'Reatância de sequência positiva por unidade de comprimento.', r0:'Resistência de sequência zero por unidade de comprimento.', x0:'Reatância de sequência zero por unidade de comprimento.', c1:'Capacitância de sequência positiva, em nF por unidade de comprimento.', c0:'Capacitância de sequência zero, em nF por unidade de comprimento.', length:'Comprimento da linha. A unidade é definida em units.', units:'Unidade de comprimento (km, mi, m, ft, kft etc.).', linecode:'Nome de LineCode contendo os parâmetros da linha.', rmatrix:'Matriz de resistências de fase da linha.', xmatrix:'Matriz de reatâncias de fase da linha.', cmatrix:'Matriz de capacitâncias de fase da linha.', windings:'Número de enrolamentos do transformador.', wdg:'Índice do enrolamento ativo nas definições individuais.', kvs:'Lista de tensões nominais dos enrolamentos, em kV.', kvas:'Lista de potências nominais dos enrolamentos, em kVA.', xhl:'Reatância percentual entre enrolamentos de alta e baixa, na base do transformador.', xht:'Reatância percentual entre alta e terciário.', xlt:'Reatância percentual entre baixa e terciário.', '%rs':'Lista das resistências percentuais dos enrolamentos.', tap:'Tap atual do enrolamento.', taps:'Lista de taps dos enrolamentos.', maxtap:'Tap máximo permitido.', mintap:'Tap mínimo permitido.', numtaps:'Quantidade de passos do comutador.', pctnoloadloss:'Perdas em vazio percentuais do transformador.', pctimag:'Corrente de magnetização percentual.', pctloadloss:'Perdas em carga percentuais do transformador.', basekv:'Tensão base da fonte ou da opção do circuito, em kV.', isc3:'Corrente trifásica de curto-circuito da fonte, em ampères.', isc1:'Corrente monofásica de curto-circuito da fonte, em ampères.', mvasc3:'Potência de curto-circuito trifásico da fonte, em MVA.', mvasc1:'Potência de curto-circuito monofásico da fonte, em MVA.', pu:'Valor em por unidade da tensão ou grandeza indicada.', maxkvar:'Limite superior de potência reativa do gerador, em kvar.', minkvar:'Limite inferior de potência reativa do gerador, em kvar.', pmpp:'Potência nominal do arranjo fotovoltaico no ponto de máxima potência, em kW.', irradiance:'Irradiância em pu relativa à condição de referência.', temperature:'Temperatura de operação conforme o modelo.', efficiency:'Curva de eficiência, quando suportada.', pctstored:'Estado de carga do armazenamento, em percentual.', kwhrated:'Capacidade energética nominal, em kWh.', kwrated:'Potência nominal do armazenamento, em kW.', state:'Estado de operação da bateria (charging, discharging, idling).', element:'Nome completo do elemento a ser monitorado ou controlado.', terminal:'Terminal do elemento ao qual o objeto se conecta.', mode:'Modo de operação; depende da classe ou da opção do Solver.', ppolar:'Usa forma polar no Monitor, conforme modo.', vipolar:'Apresenta fasores de tensão/corrente em polar no Monitor.', numsteps:'Número de passos de um banco de capacitores.', steps:'Lista de estados de passos, quando suportada.', switchedobj:'Objeto controlado pelo dispositivo.', winding:'Enrolamento de referência para controle.', vreg:'Tensão de referência do RegControl (V).', band:'Faixa de tensão do RegControl (V).', ptratio:'Relação nominal do transformador de potencial.', ctprim:'Corrente primária nominal do transformador de corrente.', timearray:'Vetor de tempos em uma curva.', mult:'Vetor de multiplicadores da curva.', npts:'Número de pontos da curva.', interval:'Intervalo temporal entre pontos; unidade conforme objeto.', hour:'Hora da simulação/curva.', sec:'Segundo da simulação.', number:'Número de passos de solução.', stepsize:'Passo temporal da solução.', controlmode:'Política de processamento dos controles (Static, Time, Off).', maxiterations:'Número máximo de iterações da solução.', maxcontroliter:'Número máximo de iterações de controle.', voltagebases:'Lista das bases de tensão fase-fase utilizadas em CalcVoltageBases.', defaultbasefrequency:'Frequência padrão em hertz.', loadmult:'Multiplicador global das cargas.', genmult:'Multiplicador global dos geradores.', tolerance:'Tolerância de convergência da solução.'
};
const sets={
 Circuit:['bus1','basekv','pu','angle','frequency','phases','r1','x1','r0','x0','mvasc3','mvasc1','isc3','isc1'],
 Vsource:['bus1','basekv','pu','angle','frequency','phases','r1','x1','r0','x0','mvasc3','mvasc1','isc3','isc1'],
 Line:['bus1','bus2','phases','linecode','length','units','r1','x1','r0','x0','c1','c0','rmatrix','xmatrix','cmatrix','normamps','emergamps','enabled','like'],
 LineCode:['nphases','r1','x1','r0','x0','c1','c0','rmatrix','xmatrix','cmatrix','units','normamps','emergamps','like'],
 Transformer:['phases','windings','wdg','bus','buses','conn','conns','kv','kvs','kva','kvas','xhl','xht','xlt','%rs','tap','taps','maxtap','mintap','numtaps','pctloadloss','pctnoloadloss','pctimag','normamps','emergamps','enabled','like'],
 AutoTrans:['phases','windings','wdg','bus','buses','conn','conns','kv','kvs','kva','kvas','xhl','xht','xlt','%rs','tap','taps','enabled','like'],
 Load:['bus1','phases','conn','kv','kw','kvar','pf','model','daily','yearly','duty','vminpu','vmaxpu','enabled','like'],
 Generator:['bus1','phases','conn','kv','kw','kvar','pf','kva','model','vpu','maxkvar','minkvar','daily','yearly','enabled','like'],
 PVSystem:['bus1','phases','kv','conn','kva','pmpp','irradiance','temperature','pf','kvar','daily','yearly','effcurve','ptcurve','enabled','like'],
 Storage:['bus1','phases','kv','conn','kva','kwrated','kwhrated','pctstored','state','daily','yearly','enabled','like'],
 Capacitor:['bus1','bus2','phases','kv','kvar','conn','numsteps','states','enabled','like'],
 Reactor:['bus1','bus2','phases','kv','kvar','conn','r','x','enabled','like'],
 RegControl:['transformer','winding','vreg','band','ptratio','ctprim','delay','enabled','like'],
 Monitor:['element','terminal','mode','ppolar','vipolar','enabled','like'],
 EnergyMeter:['element','terminal','enabled','like'],
 LoadShape:['npts','interval','mult','hour','timearray','enabled','like'],
 XYCurve:['npts','xarray','yarray','xshift','yshift','like'],
 InvControl:['derlist','mode','vvc_curve1','voltwatt_curve','deltaq_factor','enabled','like'],
 Fault:['bus1','bus2','phases','r','enabled','like'],
 Relay:['monitoredobj','monitoredterm','switchedobj','switchedterm','type','enabled','like'],
 Fuse:['monitoredobj','monitoredterm','switchedobj','switchedterm','fusecurve','enabled','like'],
 Recloser:['monitoredobj','monitoredterm','switchedobj','switchedterm','enabled','like'],
 SwtControl:['switchedobj','switchedterm','action','enabled','like']
};
const extras={nphases:'Número de fases do LineCode.',vminpu:'Tensão mínima em pu para aplicar o modelo selecionado.',vmaxpu:'Tensão máxima em pu para aplicar o modelo selecionado.',effcurve:'Nome da curva de eficiência do inversor.',ptcurve:'Curva da potência fotovoltaica em função da temperatura.',states:'Estados dos passos do capacitor.',r:'Resistência, em ohms ou conforme o objeto.',x:'Reatância, em ohms ou conforme o objeto.',transformer:'Transformador controlado pelo RegControl.',delay:'Atraso de atuação, em segundos.',derlist:'Lista de recursos distribuídos controlados.',vvc_curve1:'Curva Volt-VAr do inversor.',voltwatt_curve:'Curva Volt-Watt do inversor.',deltaq_factor:'Fator de convergência de potência reativa do InvControl.',monitoredobj:'Elemento monitorado pelo dispositivo de proteção.',monitoredterm:'Terminal monitorado.',switchedterm:'Terminal chaveado.',type:'Tipo de lógica de proteção.',fusecurve:'Curva tempo-corrente do fusível.',action:'Ação desejada do dispositivo.',xarray:'Valores de X da curva.',yarray:'Valores de Y da curva.',xshift:'Deslocamento da curva no eixo X.',yshift:'Deslocamento da curva no eixo Y.'};
Object.assign(common,extras);
const options = ['mode','controlmode','voltagebases','defaultbasefrequency','maxiterations','maxcontroliter','loadmult','genmult','tolerance','number','stepsize','hour','sec','frequency'];
const modes = ['snapshot','daily','yearly','dutycycle','direct','faultstudy','montecarlo1','montecarlo2','montecarlo3','harmonics','dynamic'];
function className(s){return Object.keys(classes).find(k=>k.toLowerCase()===String(s||'').toLowerCase())||null;}
function propertyName(s){return Object.keys(common).find(k=>k.toLowerCase()===String(s||'').toLowerCase())||null;}

// Valores sugeridos são apresentados conforme a classe e o parâmetro; não substituem a ajuda do motor.
const values={
  conn:['wye','delta'], conns:['wye','delta'], enabled:['yes','no'], units:['km','m','mi','ft','kft','cm','in','none'],
  controlmode:['static','time','off'], mode:modes,
  state:['idling','charging','discharging'], action:['open','close'],
  model:['1','2','3','4','5','6','7','8'],
  type:['current','voltage','reversepower'],
  polarity:['positive','negative'],
};
const modelDescriptions={
 Load:{'1':'Potência constante (P e Q).','2':'Impedância constante.','3':'Potência ativa constante com Q quadrático em tensão.','4':'Modelo ZIPV/CVR conforme configuração.','5':'Corrente constante.','6':'Potência ativa constante e Q fixo na aproximação do motor.','7':'P e Q constantes conforme potência e reatância.'},
 Generator:{'1':'Gerador PQ com potências especificadas.','2':'Gerador de impedância constante.','3':'Gerador controlando a tensão no motor OpenDSS.','4':'Gerador fixo em P com modelo de tensão/corrente conforme mecanismo.','5':'Gerador de corrente constante.','6':'Gerador com modelo dinâmico habilitado conforme versão.','7':'Gerador limitado por regime de corrente conforme motor.'}
};
const refs={
 linecode:'LineCode',geometry:'LineGeometry',spacing:'LineSpacing',
 daily:'LoadShape',yearly:'LoadShape',duty:'LoadShape',growth:'GrowthShape',
 effcurve:'XYCurve',ptcurve:'XYCurve',vvc_curve1:'XYCurve',voltwatt_curve:'XYCurve',
 transformer:'Transformer',element:'',switchedobj:'',monitoredobj:'',
 spectrum:'Spectrum'
};
const additionalClasses={
 'XfmrCode':'Modelo reutilizável de dados de transformador.',
 'TCC_Curve':'Curva tempo-corrente para dispositivos de proteção.',
 'DCLine':'Linha DC para usos específicos do motor.',
 'GICLine':'Linha para análise de corrente geomagneticamente induzida.',
 'IndMach012':'Máquina de indução na representação compatível com o motor.',
 'GenDispatcher':'Controle de despacho de geradores, se suportado.',
 'PriceShape':'Perfil temporal de preços.',
 'StorageController':'Controle de unidades de armazenamento.'
};
Object.assign(classes,additionalClasses);
Object.assign(common,{
  geometry:'Geometria do arranjo físico dos condutores (LineGeometry).',
  spacing:'Geometria relativa dos condutores (LineSpacing).',
  wires:'Lista de condutores (WireData).',
  cncables:'Lista de cabos de neutro concêntrico (CNData).',
  tscables:'Lista de cabos com blindagem de fita (TSData).',
  rg:'Resistividade de terra adotada no cálculo da linha, quando suportada.',
  earthmodel:'Modelo usado no cálculo dos efeitos da terra.',
  switch:'Indica linha utilizada como chave, conforme motor.',
  faultRate:'Taxa de faltas da linha para estudos de confiabilidade.',
  pctmean:'Valor percentual médio usado em variações aleatórias de carga.',
  pctstddev:'Desvio-padrão percentual usado em sorteios de carga.',
  zipv:'Coeficientes do modelo ZIPV da carga.',
  status:'Status do gerador ou elemento, conforme classe.',
  dispvalue:'Valor de despacho conforme classe.',
  maxpu:'Tensão máxima em pu conforme objeto.',
  minpu:'Tensão mínima em pu conforme objeto.',
  refu:'Referência utilizada pelo controle de inversores.',
  voltvarcurvename:'Nome de curva Volt-VAr para controle.',
  'pctcutin':'Percentual de entrada de operação do inversor.',
  'pctcutout':'Percentual de desligamento do inversor.',
  'pctpmpp':'Percentual da potência Pmpp disponível.',
  pfpriority:'Define prioridade do fator de potência no inversor, se suportado.',
  kvarmax:'Potência reativa máxima fornecida pelo inversor, em kvar.',
  kvarmaxabs:'Potência reativa máxima absorvida pelo inversor, em kvar.',
  pctidlingkw:'Perdas do inversor em espera, em %.',
  dispmode:'Modo de despacho para unidades de armazenamento.',
  pctreserve:'Estado de carga mínimo de reserva, em %.',
  pcteffcharge:'Eficiência de carregamento, em %.',
  pcteffdischarge:'Eficiência de descarregamento, em %.',
  dischargetrigger:'Limiar para descarga do armazenamento.',
  chargetrigger:'Limiar para carregamento do armazenamento.',
  machinemodel:'Modelo eletromecânico utilizado pelo gerador, conforme versão.',
  basekvll:'Tensão base entre fases (kV), conforme classe.',
  vmaxpu:'Limite superior de operação do elemento, em pu.',
  vminpu:'Limite inferior de operação do elemento, em pu.',
  kvarating:'Potência reativa nominal do capacitor, em kvar.',
  xscarray:'Matriz de reatâncias de curto-circuito entre enrolamentos do transformador.',
  x12:'Reatância percentual entre enrolamentos 1 e 2, quando aplicável.',
  x13:'Reatância percentual entre enrolamentos 1 e 3, quando aplicável.',
  x23:'Reatância percentual entre enrolamentos 2 e 3, quando aplicável.',
  leadlag:'Ajuste do RegControl em ligações de fase, quando aplicável.',
  buscoords:'Arquivo de coordenadas de barras.',
  object:'Identificação completa do objeto OpenDSS (Classe.Nome).'
});
function augment(k,arr){sets[k]=[...new Set([...(sets[k]||[]),...arr])];}
augment('Line',['geometry','spacing','wires','cncables','tscables','rg','earthmodel','switch','faultrate']);
augment('LineCode',['rg','earthmodel']);
augment('Transformer',['xscarray','x12','x13','x23','leadlag']);
augment('Load',['zipv','pctmean','pctstddev','growth','spectrum','basefreq']);
augment('Generator',['status','dispmode','dispvalue','machinemodel','spectrum']);
augment('PVSystem',['pctcutin','pctcutout','pctpmpp','pfpriority','kvarmax','kvarmaxabs','pctidlingkw','spectrum']);
augment('Storage',['pctreserve','pcteffcharge','pcteffdischarge','dischargetrigger','chargetrigger','dispmode','kvarmax','kvarmaxabs']);
augment('Capacitor',['cmatrix','r','x','harm','states']);
augment('RegControl',['maxtapchange','reversible','reverseband','reversereg','leadlag']);
augment('LineSpacing',['nconds','nphases','x','h','units']);
augment('WireData',['rdc','rac','runits','gmrac','gmrunits','radius','radunits','normamps','emergamps']);
augment('TCC_Curve',['npts','c_array','t_array']);
augment('XfmrCode',['phases','windings','conns','kvs','kvas','xhl','xht','xlt','%rs']);
augment('StorageController',['element','terminal','modedischarge','modecharge','kwtarget','kwband','enabled']);
augment('GrowthShape',['npts','year','mult']);
augment('PriceShape',['npts','interval','price','hour']);
augment('TShape',['npts','interval','temp','hour']);
augment('Spectrum',['numharm','harmonic','%mag','angle']);
const setOptionDescriptions={
  mode:'Modo de solução. Ex.: Snapshot resolve um instante; Daily percorre horas.',
  voltagebases:'Bases de tensão nominal entre fases, em kV, para CalcVoltageBases.',
  controlmode:'Processamento dos controles: Static, Time ou Off.',
  maxiterations:'Limite máximo de iterações do fluxo de potência.',
  loadmult:'Fator multiplicador global de potência das cargas.'
};
Object.assign(common,setOptionDescriptions);
function className(s){return Object.keys(classes).find(k=>k.toLowerCase()===String(s||'').toLowerCase())||null;}
function propertyName(s){return Object.keys(common).find(k=>k.toLowerCase()===String(s||'').toLowerCase())||null;}
function canonicalProperty(s){
 const prefer={kv:'kV',kvs:'kVs',kva:'kVA',kvas:'kVAs',kw:'kW',kvar:'kvar',xhl:'XHL',xht:'XHT',xlt:'XLT','%rs':'%Rs',pmpp:'Pmpp',pf:'pf',bus1:'bus1',bus2:'bus2'};
 const key=String(s||'').toLowerCase();return prefer[key]||propertyName(key)||s;
}
module.exports={commands,classes,common,sets,options,modes,values,modelDescriptions,refs,className,propertyName,canonicalProperty};
