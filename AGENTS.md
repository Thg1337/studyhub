# Critérios do StudyHub

- Em cada tarefa, use todas as skills disponíveis que sejam relevantes para o trabalho e que ajudem a reduzir o consumo de tokens. Leia apenas as instruções e referências necessárias e reaproveite o contexto já verificado.
- Prefira buscas direcionadas, saídas curtas dos comandos e verificações proporcionais ao escopo. Mantenha a cobertura dos testes necessária para confirmar o resultado.

## Agentes do projeto

As definições ficam em `.codex/agents/`. Para tarefas pequenas, avance direto. Quando houver ganho claro com trabalho em paralelo ou revisão independente, delegue ao agente com o escopo mais próximo:

- `interface` para design, animações, navegação e acessibilidade.
- `fluxos_enem` para questões, simulados, progresso e dados de estudo.
- `integracoes` para tutor, vídeo e serviços externos.
- `revisao` para verificar alterações e reproduzir regressões.
- `publicacao` para CI, deploy e verificação do domínio.

Envie o objetivo, os arquivos relevantes e a condição de conclusão. Peça um retorno curto com as evidências principais e evite delegar a mesma investigação duas vezes.
