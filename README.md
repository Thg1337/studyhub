<div align="center">

<img src="./public/studyhub-mark.svg" alt="Marca StudyHub: livro aberto em verde sobre fundo escuro" width="72" height="72" />

# StudyHub

### Estude com método para o ENEM.

Questões reais, simulados e revisão em um espaço de estudo gratuito e sem cadastro.

[Acessar o StudyHub](https://studyhub-sage-phi.vercel.app) · [Explorar recursos](#recursos) · [Executar localmente](#executar-localmente)

[![StudyHub checks](https://github.com/Thg1337/studyhub/actions/workflows/ci.yml/badge.svg)](https://github.com/Thg1337/studyhub/actions/workflows/ci.yml)

</div>

## Visão geral

O StudyHub reúne prática, correção comentada e acompanhamento do progresso para quem se prepara para o ENEM. Comece por uma matéria, resolva questões e retome os conteúdos que precisam de revisão.

![Tela inicial do StudyHub com uma questão de matemática comentada](./previa-animacoes-studyhub.jpg)

## Recursos

| Recurso | O que oferece |
| --- | --- |
| Questões do ENEM | Prática por matéria com questões reais e correção comentada. |
| Simulados | Treinos por dia de prova, cronômetro e análise de resultados. |
| Revisão espaçada | Retomada de questões erradas e conteúdos pendentes. |
| Flashcards | Cartões por assunto para revisar com frequência. |
| Tutor de IA | Explicações contextualizadas para dúvidas e questões. |
| Progresso e favoritas | Histórico de estudo e questões salvas no navegador. |

> Os dados de estudo ficam neste navegador. Use a exportação disponível no aplicativo para fazer backup. Tutor de IA e busca de vídeos dependem de chaves de API configuradas no servidor.

## Executar localmente

### Acervo de questões

Provas e treinos curados usam a [API Vestibular](https://thg1337.github.io/API-VESTIBULAR/), publicada gratuitamente no GitHub Pages. Em **Simulados e vestibulares → Personalizado**, escolha ENEM, Fuvest, Unicamp, FGV ou UFRN. As imagens e questões com quatro ou cinco alternativas são preservadas. Os treinos por assunto mantêm a curadoria existente enquanto a API não disponibiliza classificação completa por disciplina/tópico.

Veja [integração e melhorias pendentes na API](docs/design/api-vestibular-integration.md). A Groq continua responsável pelos recursos de IA.

### Ambiente local

**Requisitos:** Node.js 24 e npm. No Windows, instale ferramentas e configure downloads e cache no disco `D:` conforme as instruções do projeto.

```bash
git clone https://github.com/Thg1337/studyhub.git
cd studyhub
npm install
npm run dev:local
```

Abra http://127.0.0.1:5173. O comando `npm run dev:local` roda a interface e as rotas de API em loopback. A prática e os simulados funcionam sem cadastro. As integrações dependem das variáveis configuradas em `.env.local`, conforme [o guia de ambiente](./docs/APIS_E_AMBIENTE.md).

| Variável do servidor | Finalidade |
| --- | --- |
| `GROQ_API_KEY` | Respostas do tutor de IA. |
| `YOUTUBE_API_KEY` | Busca de vídeos. |

As questões são carregadas da API pública `api.enem.dev`. Mantenha as chaves apenas no ambiente do servidor.

## Verificação

```bash
npm test
npm run build
```

O projeto usa React, Vite, Tailwind CSS, Framer Motion, React Router e KaTeX. A integração contínua também executa os testes de interface em `e2e/`.

---

<div align="center"><sub>StudyHub · Uma questão por vez, até virar rotina.</sub></div>
