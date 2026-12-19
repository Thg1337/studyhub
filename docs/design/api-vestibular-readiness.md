# API Vestibular — prontidão para o StudyHub

Auditoria do acervo publicado em https://thg1337.github.io/API-VESTIBULAR/, catálogo gerado em 2026-12-10T17:41:01.529Z. A Groq permanece como provedor de IA. Nenhuma troca de fonte foi aplicada ao StudyHub nesta análise.

## Verificação executada

- Todos os 100 JSONs de prova foram consultados: nenhum erro HTTP/leitura e nenhuma divergência entre contagem do catálogo e payload.
- 7.959 questões; 7.824 marcadas `simulado`; 1.954 com `hasImage`.
- 3.231 vínculos de assets, correspondendo a 3.219 URLs distintas.
- Amostra de 72 imagens (12 por origem): todas acessíveis com assinatura de arquivo WebP. A auditoria não confirma fidelidade visual de todos os recortes nem a correção pedagógica de cada gabarito.
- As questões `simulado` passaram as verificações estruturais de gabarito presente nas alternativas, `answerVerified`, status e alternativas com texto ou asset.
- Catálogo respondeu com CORS `*`.
- `subject` e `topic`: nenhum registro preenchido. 3.608 questões têm área `indefinida`.

Resultados detalhados e URLs da amostra: [api-vestibular-audit.json](api-vestibular-audit.json).

## Conclusão

O acervo está publicado e utilizável para uma integração gratuita por prova/banca/ano. Não é substituição direta da ENEM.dev: o contrato JSON e a classificação são diferentes.

O GitHub Pages publica arquivos estáticos, não as rotas REST `/v1`. Para uso pessoal sem novo servidor, consumir `index.json`, ler os caminhos com hash indicados nele e resolver assets contra a base do acervo. Não deduzir a prova somente pelo ano: informar origem e, quando existente, dia.

## Adaptação necessária no StudyHub

1. Mapear IDs com namespace de origem, prova, número e gabarito A–E para o formato interno. Converter o gabarito em índice da alternativa; não assumir cinco alternativas em todas as bancas.
2. Converter `assets[].alternativeLetter` em imagens da alternativa correta. Figuras com `alternativeLetter: null` pertencem ao enunciado; também tratar imagens inline e URLs legadas dentro de alternativas.
3. Resolver caminhos `./assets/...` contra o domínio do acervo, evitando requisições erradas ao domínio do StudyHub.
4. Preservar `sharedContext`, fórmulas, fonte e figuras. Se usar HTML, sanitizar antes de renderizar; o texto isolado pode perder formatação e contexto.
5. Usar o filtro `simulado` para treino corrigível; manter anuladas, discursivas ou sem gabarito fora da correção automática.
6. Inicialmente navegar por banca/ano/área disponível. O treino atual por disciplina e tópico exige classificação verificável; não inventar Matemática/Física/Biologia para itens sem essa informação.
7. Preservar rascunhos, favoritas e histórico antigos ao acrescentar a nova fonte.

Bloqueios confirmados no código atual: `safeImageUrl` em `src/lib/safeUrl.js` não aceita `https://thg1337.github.io`, portanto bloquearia as imagens mesmo após resolver URLs relativas. `normalizeEnemQuestion` em `src/lib/enemBank.js` e a validação de questões em `src/lib/quizValidation.js` exigem cinco alternativas; há questões da nova API com quatro alternativas, como a questão 10163 da Unicamp 2027. A integração precisa ajustar esses pontos com cobertura para rascunhos e alternativas visuais.

## Fontes

- [Guia de integração](https://github.com/Thg1337/API-VESTIBULAR/blob/main/docs/INTEGRACAO.md)
- [Cobertura real de classificações](https://github.com/Thg1337/API-VESTIBULAR/blob/main/docs/CLASSIFICACOES.md)
- [Catálogo publicado](https://thg1337.github.io/API-VESTIBULAR/index.json)

O repositório diferencia a licença do código dos direitos sobre os dados e registra o status do acervo como `incerto`. Esta auditoria é técnica e voltada ao uso pessoal informado.
