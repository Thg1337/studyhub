# Referências de interface para o StudyHub

Pesquisa em 18/12/2026, com fontes oficiais. Objetivo: orientar uma interface de estudo mais legível, discreta e profissional, preservando os fluxos existentes. As recomendações abaixo são decisões para o StudyHub; não representam medidas ou especificações dos concorrentes.

## Evidências e limites

- **Páginas públicas:** conteúdo e organização das páginas oficiais do Quizlet, Descomplica e Brilliant.
- **Capturas oficiais:** documentação pública da Khan Academy, com exemplos de navegação, metas e progresso. São imagens de produto publicadas pela empresa; não uma sessão autenticada verificada nesta pesquisa.
- A página inicial da Khan Academy não devolveu conteúdo legível; a página do Quizlet bloqueou a abertura direta, mas suas páginas oficiais de recursos e ajuda foram encontradas e lidas no mecanismo de pesquisa. Não foi inspecionada a interface autenticada atual desses serviços. Não se atribuem a eles valores exatos de fonte, espaçamento ou comportamento responsivo.

## Comparação

| Referência | Evidência útil | Aplicação ao StudyHub | Evitar |
| --- | --- | --- | --- |
| Quizlet | A organização parte de um conjunto de conteúdo, seguido da escolha de atividade. A documentação apresenta flashcards, prática e testes como usos diferentes do mesmo material. | Dar nomes claros aos modos de estudo; manter título e contexto do conteúdo ao entrar na atividade; destacar uma ação para começar. | Duplicar introduções e atalhos para a mesma ação em vários cartões. |
| Khan Academy | Capturas oficiais de metas mostram navegação lateral, área principal branca, abas e barras horizontais com percentual. A documentação atual descreve resumo de progresso e fila de atividades ordenada por prazo. | Navegação estável, resumo curto no topo e próxima tarefa visível; percentual sempre acompanhado por rótulo e contexto. | Transformar conquistas e gamificação no elemento dominante de uma ferramenta pessoal. |
| Descomplica | A página comercial agrupa planos, matérias e ferramentas; repete chamadas promocionais e listas de benefícios. Explica treino por matéria/dificuldade e revisão a partir de erros. | Usar matéria, dificuldade e revisão como entradas diretas para prática; deixar filtros próximos da lista. | Transportar a densidade promocional, faixas repetidas e urgência comercial para dentro do painel. |
| Brilliant | A página pública apresenta estudo interativo, domínio das habilidades, lacunas e recomendação da próxima prática. | Relacionar progresso com a próxima ação: revisar, continuar ou praticar um assunto. | Adicionar ilustrações ou animações que disputem atenção com enunciados e anotações. |

Fontes: [Quizlet 101](https://quizlet.com/content/quizlet101), [modos de estudo do Quizlet](https://quizlet.com/features/study-modes), [metas e captura oficial da Khan Academy](https://support.khanacademy.org/hc/en-us/articles/360030694212-How-do-I-create-Course-or-Unit-Mastery-Goals-for-my-students), [painel do aluno da Khan Academy](https://support.khanacademy.org/hc/en-us/articles/46935588089997-How-do-I-use-the-student-dashboard-in-Khan-Academy), [Descomplica](https://descomplica.com.br/), [Brilliant](https://brilliant.org/).

## Direção recomendada

### Sistema visual

1. Fundo cinza quase branco, superfícies brancas, texto grafite e bordas discretas. Manter um verde sóbrio como identidade para seleção, foco e ação principal. Reservar cores semânticas para acerto, erro e aviso, sempre com texto ou ícone.
2. Tipografia de leitura: corpo de 14–16 px, metadados de 12–13 px, títulos de página de 28–32 px e entrelinha confortável. Remover o uso recorrente de texto de 9–11 px, letras excessivamente espaçadas e etiquetas em caixa alta.
3. Espaçamento consistente em uma escala de 4/8 px. Cantos moderados de 8–12 px, bordas finas e sombras leves apenas quando indicarem sobreposição. Reduzir cartões dentro de cartões, gradientes e ornamentos.
4. Cabeçalho de página com título, uma frase opcional e ação principal. Navegação lateral compacta e previsível; no celular, menu acessível e conteúdo em uma coluna. Reaproveitar os mesmos componentes de campo, botão, filtro e estado vazio.

### Aplicação por fluxo

| Área | Hierarquia recomendada |
| --- | --- |
| Início | Título curto, continuar estudo ou começar prática, resumo de poucos indicadores e matérias. Evitar hero promocional grande dentro da área de trabalho. |
| Prática e simulados | Enunciado e alternativas com maior prioridade; matéria, andamento e tempo como contexto. A explicação ocupa área legível após a resposta. Não reduzir o corpo para caber mais controles. |
| Flashcards | Lista/busca de conjuntos e contagem; na revisão, um cartão central com frente/verso claros, andamento e avaliações próximas. A ajuda oficial do Quizlet confirma o padrão cartão + navegação e opções secundárias. |
| Anotações e favoritas | Busca e filtros próximos do conteúdo; títulos, matéria e data legíveis. Editor com largura confortável e ações de salvar identificáveis. |
| Progresso | Poucos números com período e unidade, gráfico simples e indicação do que revisar. Não confundir volume de atividades com domínio do conteúdo. |

Fontes adicionais: [estudo com flashcards no Quizlet](https://help.quizlet.com/hc/en-us/articles/360030988091-Studying-with-Flashcards), [domínio de curso e unidade na Khan Academy](https://support.khanacademy.org/hc/en-us/articles/115002552631-What-are-Course-and-Unit-Mastery).

## Critério de conclusão

O redesenho deve deixar o conteúdo mais fácil de ler e a próxima ação mais evidente, mantendo rotas, dados, filtros, criação, revisão, favoritos, importação/exportação e estados de carregamento/erro. Conferir telas pequenas, tema escuro e navegação por teclado conforme o [checklist visual existente](../CHECKLIST_VISUAL.md). Esta pesquisa não registra esses testes como executados.

## Conferência no Chromium e decisões aplicadas

O navegador aberto permitiu conferir também as páginas públicas do [Quizlet em português](https://quizlet.com/br), [Khan Academy](https://pt.khanacademy.org/), [Brilliant](https://brilliant.org/) e [Descomplica](https://descomplica.com.br/). A observação do DOM e dos estilos renderizados confirmou hierarquia de títulos, ações e conteúdos; a interface autenticada não foi usada. A captura gráfica do navegador apresentou artefatos e não foi tratada como evidência de cor.

Aplicação no StudyHub: área inicial curta com próxima prática real, navegação lateral neutra, fonte de corpo 14–16px, etiquetas discretas, ícones SVG próprios, verde restrito a ações/seleção, estados vazios claros e movimento suave de 120/220/320ms. Todo o produto é gratuito e sem publicidade; removidas chamadas comerciais de conta e documentos legais. As funções de estudo e os dados existentes foram preservados.
