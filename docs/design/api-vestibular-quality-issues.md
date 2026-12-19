# API Vestibular: questões em quarentena

A auditoria das 100 provas normalizou 7.824 questões marcadas para simulado. Após ajustar seis falsos negativos da validação de revisão (maiúsculas significativas em fórmulas/unidades e uma heurística aritmética destinada à IA), restaram **oito questões com alternativas exatamente duplicadas**. O adaptador agora as exclui do treino corrigível: **7.816 questões utilizáveis**.

Comparamos texto em NFC, espaços normalizados e imagens das alternativas, preservando maiúsculas e minúsculas. A marcação `answerVerified` da API não elimina essas inconsistências de conteúdo. A auditoria é estrutural; não certifica todos os recortes ou gabaritos do acervo.

| Fonte | Ano | Questão | Prova / ID da questão | Duplicação |
| --- | --- | --- | --- | --- |
| Unicamp | 2027 | 8 | 196 / 10154 | A = B: `CO2,` |
| Unicamp | 2027 | 9 | 196 / 10155 | A = B: `Au3+;` |
| Unicamp | 2026 | 50 | 195 / 10124 | A = B = C = D: `.` |
| Unicamp | 2022 | 60 | 191 / 9846 | A = C e B = D; conferir expoentes |
| Unicamp | 2023 | 51 | 192 / 9909 | C = D; conferir fórmula |
| ENEM (enem.dev) | 2013 | 68 | 13 / 1897 | A = E: mesma imagem |
| FUVEST | 1999 | 16 | 41 / 4092 | A = E: mesmo texto |
| FUVEST | 1984 | 12 | 100 / 5942 | A = E: mesmo texto |

Revisar cada registro contra o PDF oficial antes de corrigir o acervo ou remover a quarentena. A questão Unicamp 2026 nº 50 contém somente pontos nas quatro alternativas e depende dessa revisão; não há conteúdo suficiente para reconstruí-las com segurança.

O [relatório JSON](api-vestibular-quality-issues.json) inclui IDs, textos completos, imagens, pares duplicados e URLs dos arquivos de prova para comunicar os problemas à API. Nenhum dado de origem foi alterado.
