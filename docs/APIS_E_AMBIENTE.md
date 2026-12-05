# APIs e variáveis de ambiente

As funções em `api/` atendem o tutor de IA e a busca de vídeos. As questões do ENEM vêm diretamente de `api.enem.dev` no navegador; progresso, favoritas e flashcards ficam no armazenamento local do navegador.

## Configuração

| Variável | Uso | Necessária para |
| --- | --- | --- |
| `GROQ_API_KEY` | Autentica o servidor na API da Groq | `POST /api/chat` |
| `YOUTUBE_API_KEY` | Autentica o servidor na YouTube Data API | `GET /api/youtube` |
| `ALLOWED_ORIGIN` | Lista opcional de origens adicionais, separadas por vírgula | Chamadas de outras origens em produção |
| `CHAT_DAILY_REQUEST_LIMIT` | Teto compartilhado de solicitações diárias à Groq | Obrigatório para o chat em produção |
| `CHAT_IP_REQUESTS_PER_MINUTE` | Limite de tentativas por minuto por IP IPv4 ou prefixo IPv6 | Opcional. Em produção, o padrão é 12 |
| `YOUTUBE_DAILY_REQUEST_LIMIT` | Teto compartilhado opcional de buscas diárias ao YouTube | Cota diária de vídeos |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Credenciais Redis geradas pela integração da Vercel | Qualquer teto diário compartilhado ativo |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Par alternativo para uma instância da Upstash configurada fora da integração | Quando o Redis for configurado manualmente |

Configure as chaves nas variáveis de ambiente do projeto que executa as funções. Não use prefixo `VITE_` nem coloque chaves no código do frontend: variáveis com esse prefixo são incluídas no bundle do navegador. Se uma chave estiver ausente, somente a rota correspondente retorna HTTP 500 com uma mensagem de configuração.

`npm run dev` inicia apenas o frontend Vite. Para testar `/api/chat` e `/api/youtube` localmente, use um ambiente que execute as funções de `api/` e forneça as variáveis acima. Os arquivos `.env` e `.env.local` estão ignorados pelo Git.

Em produção, as funções aceitam a origem do próprio site. `ALLOWED_ORIGIN` acrescenta outras origens completas, por exemplo `https://preview.exemplo.com,https://app.exemplo.com`; não é necessário incluir o domínio do próprio deploy. Requisições sem `Origin` só passam quando o navegador informa `Sec-Fetch-Site: same-origin` ou envia um `Referer` da mesma origem. Fora de `NODE_ENV=production`, a checagem de origem é desativada. Essa checagem não substitui autenticação nem limita o número de requisições; limites de tráfego dependem da configuração da plataforma.

## `POST /api/chat`

Corpo JSON:

```json
{
  "messages": [{ "role": "user", "content": "Explique a fotossíntese" }],
  "system": "Responda de forma breve",
  "temperature": 0.7,
  "max_tokens": 1024
}
```

`messages` deve ser uma lista com pelo menos uma mensagem não vazia e no máximo 40 entradas. Cada `content` pode ter até 4.000 caracteres; a soma pode ter até 40.000. `system` é opcional e pode ter até 4.000 caracteres. Papéis diferentes de `assistant` são enviados como `user`. O modelo é fixo em `openai/gpt-oss-20b`; se o corpo informar outro `model`, a rota retorna 400. `temperature` é limitada a 0–2 e `max_tokens` a 1–3.000.

Em sucesso, a rota devolve a resposta JSON da Groq. A consulta ao provedor expira após 25 segundos.

### Teto diário da IA

Antes do deploy de produção, configure `CHAT_DAILY_REQUEST_LIMIT` como um inteiro positivo no ambiente da Vercel e conecte uma instância Redis da Upstash ao projeto. O Marketplace configura `KV_REST_API_URL` e `KV_REST_API_TOKEN` automaticamente. Mantenha o token apenas no servidor. O contador reinicia à meia-noite UTC e guarda apenas a contagem agregada de solicitações enviadas ao provedor, inclusive quando o provedor falha. Cada solicitação pode pedir no máximo 3.000 tokens de saída. O orçamento diário conta solicitações ao provedor.

Em produção, o chat retorna 503 se o teto estiver ausente, a configuração for inválida ou o contador estiver indisponível. Ao atingir a cota, a função retorna 429. Em desenvolvimento e preview, o teto é opcional.

Em produção, a função também aplica 12 solicitações por minuto por endereço IPv4 ou prefixo IPv6 /64. Ajuste o limite com `CHAT_IP_REQUESTS_PER_MINUTE`. Na Vercel a função usa o endereço informado pela plataforma em `x-vercel-forwarded-for`. Requisições sem um endereço válido retornam 503. O Redis reserva as duas cotas em uma operação, sem guardar o IP em texto claro. O contador por IP expira em até dois minutos após a última reserva. Para testar o limite em preview ou localmente, configure também o teto diário e o Redis.

## `GET /api/youtube`

Parâmetros de consulta: `q` é obrigatório e limitado aos primeiros 200 caracteres; `maxResults` é opcional, usa 6 por padrão e é limitado a 1–12. A busca solicita apenas vídeos e retorna o JSON da YouTube Data API. A consulta ao provedor expira após 15 segundos.

Exemplo: `/api/youtube?q=fotoss%C3%ADntese&maxResults=6`.

O navegador e a instância reutilizam buscas bem-sucedidas por até cinco minutos. A instância compartilha a mesma consulta entre requisições simultâneas e guarda até 100 buscas. Se o provedor estiver indisponível ou limitado, uma busca anterior pode ser exibida por até uma hora a partir da consulta original.

Configure `YOUTUBE_DAILY_REQUEST_LIMIT` com um inteiro positivo para ativar o orçamento compartilhado de buscas usando as mesmas variáveis Redis da IA. Apenas consultas feitas ao provedor contam para esse teto. O contador de vídeo reinicia à meia-noite do horário do Pacífico, assim como a cota do YouTube. [Documentação da cota do YouTube](https://developers.google.com/youtube/data/determine_quota_cost)

## Respostas de erro

| HTTP | Condição |
| --- | --- |
| 400 | Entrada inválida, termo de busca ausente ou modelo não permitido |
| 403 | Origem não permitida em produção |
| 405 | Método HTTP incorreto |
| 429 | Limite diário de IA ou vídeo, limite por IP ou limite do provedor |
| 500 | Chave ausente ou erro interno da função |
| 502 | Falha do provedor |
| 503 | Contador indisponível ou configuração incompleta do limite |
| 504 | Tempo esgotado ao consultar o provedor |

As funções retornam JSON com a propriedade `error`. Nos casos de cota, retornam também `code` com `chat_daily_limit`, `youtube_daily_limit`, `chat_provider_rate_limit`, `chat_ip_rate_limit` ou `youtube_provider_rate_limit`. As respostas de cota diária e de limite por IP incluem `Retry-After` com o horário de reinício. A resposta de limite do provedor repassa esse cabeçalho quando disponível. Uma resposta gerada pela plataforma pode ter outro formato.

Em produção, as integrações registram eventos `studyhub.provider` com serviço, código HTTP, resultado e duração. Os logs contêm os resultados e tempos do provedor, sem registrar termos de busca, conversas ou chaves.
