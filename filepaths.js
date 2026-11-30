'use strict';
// Reconhecimento de referências a arquivos para IntelliSense no editor OpenDSS.
// Não muda as letras maiúsculas/minúsculas nem o conteúdo do arquivo original.
const path = require('path');
const {stripComment} = require('./parser');

function analyzePathInput(line, column) {
  const code = stripComment(line);
  if (column > code.length) return null; // dentro de comentário
  let kind, start;
  const directive = code.match(/^\s*(Redirect|Compile|BusCoords)\s+/i);
  if (directive) {
    kind = /^(redirect|compile)$/i.test(directive[1]) ? 'dss' : 'data';
    start = directive[0].length;
  } else {
    // Opções File/SngFile/DblFile utilizadas em curvas de carga e outras entradas.
    // A busca também funciona dentro de mult=(file='Curva.csv').
    const before = code.slice(0, column);
    const re = /(?:^|[\s(])(?:File|SngFile|DblFile|CsvFile)\s*=\s*/gi;
    let m, last = null;
    while ((m = re.exec(before))) last = m;
    if (!last) return null;
    kind = 'data';
    start = last.index + last[0].length;
  }
  const opener = code[start];
  let closer = null;
  if (opener === '"' || opener === "'") {
    closer = opener;
    start++;
  } else if (directive && opener === '(') {
    closer = ')';
    start++;
  }
  let end;
  if (closer) {
    const closing = code.indexOf(closer, start);
    end = closing === -1 ? code.length : closing;
  } else if (!directive && kind === 'data') {
    const trailing = code.slice(start).search(/[\s,\])}]/);
    end = trailing === -1 ? code.length : start + trailing;
  } else {
    // Comando de arquivo sem aspas: o argumento completo é um caminho.
    end = Math.max(start,code.trimEnd().length);
  }
  if (column < start || column > end) return null;
  return {kind, start, end, typed:code.slice(start, column), quoted:!!closer, opener, code};
}

function relativeFile(fromFile, target) {
  return path.relative(path.dirname(fromFile), target).replace(/\\/g, '/');
}

function matchingFileSuggestions(context, sourceFile, targets, limit=180) {
  const typed = context.typed.replace(/\\/g, '/').toLowerCase();
  const unique = new Set(), items = [];
  for (const target of targets) {
    const relative = relativeFile(sourceFile,target);
    if (!relative || target === sourceFile || unique.has(relative)) continue;
    unique.add(relative);
    if (context.kind === 'dss' && !/\.dss$/i.test(relative)) continue;
    const base = path.posix.basename(relative).toLowerCase();
    const whole = relative.toLowerCase();
    // Busca pelo início do nome, por pedaço do nome ou por caminho de subpasta.
    if (typed && !whole.includes(typed) && !base.includes(typed)) continue;
    let score = 5;
    if (whole === typed) score = 0;
    else if (whole.startsWith(typed)) score = 1;
    else if (base.startsWith(typed)) score = 2;
    else if (whole.includes(typed)) score = 3;
    else if (base.includes(typed)) score = 4;
    // Prioriza a pasta atual em empates.
    const depth = relative.split('/').length;
    items.push({relative,base:path.posix.basename(relative),score,depth});
  }
  items.sort((a,b)=>a.score-b.score || a.depth-b.depth || a.relative.localeCompare(b.relative, 'pt-BR'));
  return items.slice(0,limit).map(item=>({
    ...item,
    // Não duplica aspas já digitadas; adiciona aspas para nomes com espaços.
    insert:context.quoted?item.relative:/[\s!]/.test(item.relative)?`"${item.relative}"`:item.relative
  }));
}

module.exports={analyzePathInput,relativeFile,matchingFileSuggestions};
