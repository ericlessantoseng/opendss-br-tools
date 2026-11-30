# OpenDSS BR Tools

Extensão do **Visual Studio Code** para edição de arquivos `.dss`, com suporte à linguagem OpenDSS e explicações em português.

**Versão pública inicial:** `0.1.0`.

## Recursos

- Destaque de sintaxe para comandos e propriedades do OpenDSS.
- IntelliSense com sugestões contextuais de comandos, propriedades e valores.
- Sugestões de barras, objetos e arquivos identificados no projeto.
- Ajuda contextual em português para parâmetros comuns.
- Navegação até definições e referências (`F12` e `Shift+F12`).
- Renomeação assistida de símbolos reconhecidos (`F2`), com revisão da prévia.
- Diagnósticos preventivos e formatação conservadora de linhas de continuação (`~`).
- Snippets e inserção guiada de modelos de componentes.

> O catálogo de propriedades é parcial. A extensão não executa o OpenDSS nem calcula fluxo de potência; utilize o motor OpenDSS para validar seus modelos elétricos.

## Instalação

Em uma [release do GitHub](../../releases), baixe o arquivo `.vsix` e, no VS Code, abra **Extensões → ... → Instalar do VSIX...**.

## Gerar a extensão a partir do código-fonte

Requisitos: **Node.js/npm** e **Visual Studio Code**.

1. Baixe ou clone este repositório.
2. Abra o terminal na pasta que contém `package.json`.
3. Execute:

```powershell
npx --yes @vscode/vsce package
```

Isso gera o arquivo `opendss-br-tools-0.1.0.vsix`. O `npx` precisa de acesso à internet na primeira utilização para obter o empacotador, caso ele não esteja instalado no computador.

## Organização

- `extension.js`: ativação e integração com o editor.
- `catalog.js`, `intellisense.js`, `help.js`: catálogo e sugestões em português.
- `parser.js`, `project-index.js`, `cursor-context.js`, `filepaths.js`: interpretação e indexação de arquivos DSS.
- `diagnostics.js` e `formatter.js`: avisos e formatação.
- `syntaxes/`, `snippets/`, `language-configuration.json`: definição da linguagem.
- `package.json`: manifesto da extensão.

## Licença

MIT. Consulte [LICENSE](LICENSE).
