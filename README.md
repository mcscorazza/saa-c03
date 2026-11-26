# Curso SAA-C03

Abra o `index.html` no navegador (duplo clique). Não precisa instalar nada nem subir servidor.

## Estrutura
- `content/`: um arquivo por módulo (aulas, flashcards, questões) e `extras.js` (páginas de consulta, treinador, planos)
- `content/deep/`: aprofundamento de cada módulo, casos resolvidos e questões extras, anexados com `COURSE.deepen`
- `assets/`: motor (`app.js`), laboratórios interativos (`widgets.js`) e estilos

## Progresso
Fica salvo no navegador (localStorage). Use **Exportar** de tempos em tempos como backup, ou para trocar de navegador ou computador.

## Como adicionar uma questão
No array `questions` do módulo:

```js
{ d: 1, q: 'Enunciado', o: ['*Alternativa correta', 'Errada', 'Errada', 'Errada'], e: 'Explicação' }
```

`d` é o domínio (1 a 4). O `*` marca as corretas. As alternativas são embaralhadas na tela. Em múltipla resposta, escreva "(Escolha 2)" no enunciado.

O progresso é ligado à posição de cada item, então adicione os novos no **fim** da lista. Como o arquivo de `content/deep/` é anexado depois do arquivo base, adicione sempre no fim do arquivo `deep`.

## Sintaxe das aulas
`## título`, `### subtítulo`, blocos de código entre linhas `~~~` (escreva `\${` para exibir `${`), `- lista`, `| tabela |`, `**negrito**`, `{{código}}`, `>> A -> B` (fluxo) e blocos `:::exam`, `:::warn`, `:::tip`, `:::info`, `:::reveal pergunta`, fechados com `:::`.
