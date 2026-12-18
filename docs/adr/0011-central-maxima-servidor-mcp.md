# ADR 0011 · Central Máxima: servidor MCP com OAuth, por nível

> Autor: Arquiteto · Data: 18/12/2026 · Status: **aceita** pelo dono em 18/12/2026 (D-1045 a D-1048)
> Completa as ADRs [0006](0006-central-maxima-nucleo-de-dominio-compartilhado.md) (o MCP é um canal do núcleo), [0009](0009-central-maxima-modelo-de-acesso.md) (token delegado, revogável, "via agente") e [0010](0010-central-maxima-arquitetura-em-camadas-e-portas.md) (o MCP é adaptador de entrada).

## Contexto

O dono quer usar a Central inteira por um app de IA (Claude, ChatGPT, Cursor e outros), cada pessoa no seu nível: propriedade, consultor e campo, gestão. As ADRs 0006, 0009 e 0010 já previam o MCP como mais um canal do mesmo núcleo, com o token OAuth da própria pessoa (ENG-179), mas nada estava construído.

## Decisões do dono (18/12/2026)

| Decisão | O quê |
|---|---|
| D-1045 | **O agente faz direto.** Com as mesmas permissões da pessoa no app. O app de IA pergunta antes de cada ação, e a chamada fica registrada como feita pelo agente. |
| D-1046 | **Todo mundo pode conectar**: dono, gerente, capataz, vaqueiro, consultor, gestor, diretoria e suporte. Cada um só vê e faz o que já pode no app. |
| D-1047 | **Qualquer app de IA se cadastra sozinho** (registro dinâmico do OAuth). A pessoa vê o nome do app na tela de consentimento e aprova ou recusa. |
| D-1048 | **O segundo fator da equipe Máxima vale para o agente por confirmação de uma sessão.** Ver abaixo. |

## Decisão

1. **Servidor de autorização:** o OAuth 2.1 Server do Supabase Auth, com PKCE, descoberta e registro dinâmico. A tela de consentimento fica no app, em `/oauth/consentir`.
2. **Servidor MCP:** uma Edge Function (`mcp`), sem estado, que aceita só token emitido para agente (com `client_id`). Ela verifica a pessoa como as outras funções: sessão, pessoa ativa e segundo fator. A lista de ferramentas segue as áreas da pessoa.
   - **Escritas:** usam a mesma `DefinicaoDaFuncao` das Edge Functions, no mesmo processo, então a autorização e o caso de uso são os mesmos.
   - **Leituras:** usam o token da pessoa, com o RLS.
3. **Segundo fator (D-1048):** o Auth cria uma **sessão nova** na troca do código, e o único método dela é `oauth_provider/authorization_code`. Por isso o token do agente sai sempre `aal1`, mesmo que a pessoa tenha confirmado o código na tela de consentimento. O teste de integração `segundoFatorDoAgente` prova isso. A regra fica assim:
   - na tela de consentimento, quem é da equipe Máxima confirma o código do autenticador (sessão `aal2` do app). Em seguida, `central.confirmar_conexao_de_agente(authorization_id)` grava a confirmação ligada ao pedido e ao app;
   - a confirmação é gravada **antes** de abrir os detalhes do pedido, porque o Auth reaprova sozinho o app que já tinha consentimento;
   - na primeira chamada, o MCP chama `central.vincular_sessao_do_agente()`. A função liga a sessão do agente (claims `session_id` e `client_id` do token verificado) à confirmação da mesma pessoa e do mesmo app feita até 15 minutos antes de a sessão nascer;
   - **cada confirmação vale para uma sessão só.** A renovação do token mantém a sessão, e o vínculo continua valendo;
   - `central.sessao_cumpre_o_segundo_fator()` passa a aceitar essa sessão vinculada. O nível nunca vem de parâmetro nem de cabeçalho, o que mantém o adendo de 13/12 da ADR 0009: a prova é o próprio token verificado mais o registro gravado por uma sessão `aal2`.
4. **Marca "via agente":** as funções do banco gravam `central.via = 'api'` por `set_config` local. Por isso a origem fica numa tabela própria de chamadas do agente, gravada pelo MCP a cada ferramenta.
5. **Ficam fora do MCP, por segurança:** senha provisória, primeiro acesso, aceitar convite, registrar aparelho, códigos de reserva do segundo fator e o atendimento de pedido LGPD.

## Consequências

- **Mais fácil:** um canal novo sem regra nova. O que a pessoa pode no app é exatamente o que o agente pode.
- **Mais difícil:** o vínculo da sessão do agente é uma segunda forma de cumprir o segundo fator, que precisa ser coberta pelos testes de integração.
- **Vigiar:**
  - o OAuth 2.1 Server do Supabase ainda está em beta;
  - ligar o servidor OAuth em homologação e produção é configuração no painel, com o caminho `/oauth/consentir` e a URL do site, e cabe ao dono;
  - se o Auth passar a herdar o `aal2` da sessão que aprovou, o vínculo deixa de ser necessário.

## Explicação para o dono

Cada pessoa pode ligar o seu app de IA à própria conta da Central. O app só faz o que a pessoa já pode fazer no app. Quem é da equipe Máxima confirma o código do autenticador na hora de conectar, e essa confirmação vale só para aquela conexão. Dá para desligar o app a qualquer momento, e quem é desligado da Central perde o acesso na hora.
