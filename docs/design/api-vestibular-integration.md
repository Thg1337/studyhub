# API Vestibular no StudyHub

## Integração aplicada

O StudyHub usa o acervo estático publicado em `https://thg1337.github.io/API-VESTIBULAR/` para carregar provas e treinos curados. Não é necessária outra hospedagem nem uma chave para as questões. A Groq permanece no tutor e na geração por IA.

Em **Simulados e vestibulares → Personalizado**, escolha a banca e uma prova do catálogo. ENEM mantém seleção por ano, idioma, áreas e formatos com tempo de prova. As outras bancas são treinos personalizados: seus tempos e distribuição não são apresentados como um formato oficial de aplicação.

O cliente lê os caminhos com hash do catálogo, valida a origem de cada prova, limita cache e reconsulta o catálogo quando um deploy remove um arquivo antigo. Cancelamentos e falhas não ficam salvos como respostas válidas.

Enunciados, contextos compartilhados, tabelas, formatação básica e imagens são convertidos para conteúdo seguro. Imagens de alternativas e caminhos relativos são tratados. Não é inserido HTML remoto diretamente no DOM. A política de segurança publicada permite as requisições e os assets do projeto, sem liberar todo o GitHub Pages.

São aceitas quatro ou cinco alternativas em questões oficiais. Questões geradas por IA continuam exigindo cinco. A identidade inclui origem/prova/questão; a seleção não confunde o ID do banco com o número no caderno. Fonte, figuras e gabarito são preservados em favoritas, revisão, histórico e backup, mantendo a leitura dos dados antigos.

## Evidência de verificação

Uma leitura real dos 100 arquivos publicados encontrou 7.959 questões. Das **7.824 marcadas `simulado: true`, 7.816 foram aceitas**. O StudyHub coloca outras **oito em quarentena** porque apresentam alternativas idênticas após a extração; não entram nos treinos corrigidos. A comparação preserva maiúsculas/minúsculas relevantes em unidades e genética. A auditoria anterior verificou 72 URLs de imagens, todas acessíveis em WebP; isso não comprova fidelidade visual de cada recorte.

Testes locais cobrem imagens no enunciado e alternativas, contexto compartilhado, quatro/cinco opções, seleção por banca, cache/cancelamento, atualização de catálogo, preservação de estudos antigos e backup. A verificação de navegador aplica também a Content-Security-Policy de produção à prova ilustrada.

## O que ainda melhorar na API

### Prioridade 1 — corrigir oito questões com alternativas indistinguíveis

Revisar contra os PDFs e republicar as questões de IDs `10154`, `10155`, `10124`, `9846`, `9909` (Unicamp), `1897` (ENEM/enem.dev), `4092` e `5942` (Fuvest). Há texto de fórmula perdido, opções reduzidas a `.` e imagem/texto repetido entre alternativas. Enquanto a extração não for corrigida, a API deve informar `simulado: false` ou um estado de qualidade apropriado. Detalhes por prova e número: [relatório dos oito itens](api-vestibular-quality-issues.md).

### Prioridade 2 — classificação verificável

No catálogo auditado, `subject` e `topic` estão vazios nas 7.959 questões, e 3.608 têm `area: "indefinida"`. Preencher esses campos com uma taxonomia estável e evidência/revisão é o passo necessário para o acervo inteiro aparecer corretamente em treinos por matéria e assunto. Até lá o StudyHub usa a curadoria explícita já existente para treinos temáticos e oferece as demais provas por banca/edição/área disponível. Não inventa a matéria das questões sem classificação.

### Prioridade 3 — descrições e revisão visual das imagens

Vários `altText` identificam somente um recorte/alternativa. Acrescentar descrições com o conteúdo relevante de gráficos, fórmulas, eixos, valores, legendas e tabelas melhora acessibilidade e permite ajudar o tutor que recebe texto. Conferir manualmente figuras, alternativas e contextos compartilhados contra os PDFs originais; uma imagem abrir sem erro não garante que o recorte esteja completo ou associado à questão correta.

### Melhorias recomendadas — rastreabilidade e atualização

- Publicar referências oficiais de prova e gabarito por edição, com página e, se possível, localização do recorte por questão. O site usa a página do acervo como referência quando não há um link oficial utilizável no payload.
- Expor no catálogo contagens corrigíveis (`simulado`) por prova, além do total, e cobertura de classificação/imagens. Assim a interface pode explicar antes do carregamento por que uma prova tem menos questões no treino que no catálogo.
- Manter IDs estáveis, marcar anuladas/sem gabarito/discursivas corretamente e registrar revisão/proveniência das correções. Não transformar as 135 questões fora do filtro em corrigíveis sem evidência.
- Continuar publicando todos os arquivos referenciados pelo mesmo catálogo de forma coerente. Retê-los por um período após a troca de hash reduz falhas em sessões abertas durante um deploy.

Estas melhorias não exigem uma API REST paga nem hospedagem adicional para uso pessoal. Não há garantia de acervo “perfeito” sem conferência editorial dos dados. O repositório da API não foi alterado por esta integração.

## Limite do tutor atual

Exibir as imagens no site e enviar imagens ao modelo são operações diferentes. Nesta integração, o tutor continua recebendo texto, descrições e contexto; não foi trocado o modelo Groq nem ativado envio de fotos. A interface informa esse limite ao aluno.

Referências: [guia da API](https://github.com/Thg1337/API-VESTIBULAR/blob/main/docs/INTEGRACAO.md), [classificações](https://github.com/Thg1337/API-VESTIBULAR/blob/main/docs/CLASSIFICACOES.md), [auditoria inicial](api-vestibular-readiness.md).
