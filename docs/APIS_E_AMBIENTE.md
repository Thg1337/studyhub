# APIs e variáveis de ambiente

Use Node.js 24 e execute `npm run dev:local`. A prévia em `http://127.0.0.1:5173` usa as mesmas funções da aplicação. Para conectar provedores de teste, copie `.env.example` para `.env.local` e preencha os campos necessários. Use variáveis do servidor para segredos. No Windows, mantenha ferramentas, dependências, downloads e caches no disco D:.

## Configuração por serviço

| Variável | Finalidade |
| --- | --- |
| `APP_ORIGIN` | Origem exata que pode enviar requisições de sessão, IA e cobrança. Use a URL local completa ou a origem HTTPS do ambiente. |
| `ALLOWED_ORIGIN` | Origens adicionais permitidas para a busca de vídeos, separadas por vírgula. |
| `GROQ_API_KEY`, `YOUTUBE_API_KEY` | Autenticam as funções nas APIs de IA e vídeo. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Contadores temporários de segurança. Use Redis separado por ambiente. |
| `CHAT_DAILY_REQUEST_LIMIT`, `YOUTUBE_DAILY_REQUEST_LIMIT` | Teto global por dia. Produção exige os dois para liberar as respectivas integrações. |
| `CHAT_IP_REQUEST_LIMIT`, `CHAT_USER_REQUEST_LIMIT`, `YOUTUBE_IP_REQUEST_LIMIT`, `AUTH_IP_REQUEST_LIMIT` | Limites por minuto. Configure todos em produção. |
| `CHAT_FREE_DAILY_REQUEST_LIMIT`, `CHAT_PLUS_DAILY_REQUEST_LIMIT` | Franquia diária por conta, conforme o plano confirmado no servidor. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Conta e acesso restrito às operações de cobrança no Supabase. |
| `LOGIN_MONITOR_ADMIN_IDS` | UUIDs das contas autorizadas a consultar os logins, separados por vírgula. Deixe vazio até aplicar a migração do monitor. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID` | Chave da API, segredo de assinatura do webhook e preço recorrente aprovado no ambiente. |

## Teste de conta e cobrança

1. Em um projeto Supabase de teste, aplique [a migração de cobrança](../supabase/migrations/202612040001_billing.sql). Habilite cadastro por e-mail com confirmação. Configure os modelos de confirmação e login para enviar o código `{{ .Token }}`. Configure a entrega por SMTP conforme o ambiente e confira os limites e a validade do código.
2. Na Stripe em modo de teste, crie um preço recorrente e habilite o portal de cobrança. Use a chave de teste e mantenha os dados do cartão no checkout hospedado.
3. Configure o endpoint `/api/stripe-webhook` no ambiente que receberá os eventos. Para testes locais, encaminhe eventos da Stripe de teste para `http://127.0.0.1:5173/api/stripe-webhook` e use o segredo desse encaminhamento. Assine `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid` e `invoice.payment_failed`.
4. Abra **Entrar → Criar conta**, preencha e-mail e senha e confirme o código recebido. Saia da conta e teste a entrada com a senha. O acesso por código continua disponível para contas existentes. Teste o clique para assinar, o envio repetido de eventos, o acesso após confirmação da assinatura, o cancelamento e a exclusão da conta. Use somente dados e cartões de teste fornecidos pela Stripe.
5. As exclusões removem a conta e os vínculos locais de cobrança. Uma assinatura ativa ou checkout pendente precisa ser encerrado primeiro. Dados de estudo no navegador podem ser apagados em **Privacidade**.

Para testar o cadastro sem consumir a cota de e-mails, use um projeto Supabase de teste e defina `STUDYHUB_LOCAL_SIGNUP_WITHOUT_EMAIL=1` no `.env.local`. Reinicie a prévia. As contas são gravadas no Supabase de teste. Remova a variável ou mude para `0` e reinicie para voltar a pedir código nos próximos cadastros.

## Monitor de logins

1. Configure o Supabase de teste conforme a seção acima. A Stripe não é necessária para testar o login ou o monitor.
2. Aplique [a migração do monitor](../supabase/migrations/202612040002_login_activity.sql) no Supabase de teste.
3. Abra **Entrar** e acesse a conta que vai administrar o monitor. Copie o **User UID** dessa conta em **Authentication → Users**. Coloque o UUID em `LOGIN_MONITOR_ADMIN_IDS` no `.env.local` e reinicie a prévia.
4. Entre novamente e abra **Minha conta → Monitor de logins → Ver acessos**. Confira o total em 24 horas, em 7 dias, as contas únicas e os horários recentes. Confirme que uma segunda conta, fora da lista, não consegue consultar o monitor.

O registro começa após a ativação e inclui somente confirmações de login bem-sucedidas feitas no StudyHub. A tabela guarda a identificação da conta e o horário. A exclusão da conta remove seus eventos. Se o banco estiver indisponível, o login continua e o servidor registra apenas que a gravação falhou.

Antes de ativar o monitor para alunos, defina o prazo de retenção e configure a limpeza periódica no [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart). Por exemplo, para retenção de 30 dias, programe diariamente `delete from public.studyhub_login_events where signed_in_at < now() - interval '30 days';`.

## IA e vídeos

O chat aceita JSON com uma operação conhecida e mensagens de texto. As instruções de sistema vivem no servidor. Toda chamada à Groq, inclusive reenvios, conta para os limites de uso. O limite diário do chat reinicia à meia-noite UTC e o do YouTube à meia-noite no horário do Pacífico. Os termos de vídeo são enviados no corpo de `POST /api/youtube`. Os eventos da aplicação registram serviço, status e duração, sem registrar mensagens, termos ou chaves.

## Antes de qualquer publicação

- Confirme se uma versão antiga foi publicada com variáveis `VITE_` da Groq ou do YouTube. Revogue as chaves usadas por esses builds, se houver.
- Confirme no domínio HTTPS, HSTS e CSP. Revise origens e limites, retenção e acesso aos logs. Configure alertas de gasto na Vercel e na Groq.
- Revise acesso administrativo ao Supabase, a política de backup e a restauração. Valide faturamento, cancelamento e eventos duplicados na Stripe de teste.
- Finalize a Política de Privacidade e os Termos com identificação do responsável, contato, prazos de retenção e regras aplicáveis a menores. Confira ferramentas de análise ou rastreamento no ambiente que será publicado.
