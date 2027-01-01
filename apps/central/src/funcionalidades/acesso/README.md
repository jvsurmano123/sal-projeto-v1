# Funcionalidade · acesso

Entrar na Central com o e-mail e a senha criada na própria Central, ou com o nome de usuário (T-002), pedir o segundo fator da equipe Máxima (T-004), conferir o acesso antes de abrir qualquer página e mostrar os estados de acesso (T-009). Tarefas #345 e #346, épico #305.

## Telas e pranchetas (Paper, página 08 · Fazenda e acesso)

| Arquivo                            | Prancheta                                                                                                                             | O que mostra                                                                                                                                                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `telas/TelaEntrar.tsx`             | T-002 (conteúdo) na moldura da tela de entrar no PC refeita pelo dono ("T-001 · Entrar com celular · PC", v2) e na do celular (D-888) | E-mail, senha com Mostrar/Esconder, Entrar (carregando "Entrando…"), erros com o que fazer; com `?motivo=sessao_expirada`, o título do T-009 "Precisamos confirmar que é você"                                                                                                    |
| `telas/TelaSegundaConfirmacao.tsx` | T-004 ("2FA da equipe Máxima", prancheta do celular, na moldura de acesso)                                                            | "Segunda confirmação" com o código do app autenticador, "Confiar neste aparelho por 30 dias", a dica do primeiro uso e "Usar um código de reserva"; no primeiro uso, o QR code (com a chave para digitar) e, depois do primeiro código, os 8 códigos de reserva mostrados uma vez |
| `telas/PortaoDeAcesso.tsx`         | T-009                                                                                                                                 | Envolve todas as rotas da Central: carregando (esqueleto), falha ao conferir (com "Tentar novamente"), sem sessão → `/entrar`, sessão expirada → `/entrar?motivo=sessao_expirada&voltar=…`, sem papel na equipe Máxima → "Seu acesso é pelo app atual"                            |

## Regras

- No núcleo, só e-mail e senha (D-832, D-924); o celular (D-314) fica para a fase do campo.
- Quem tem papel ativo na `central.equipe_maxima` entra; quem não tem vê o T-009 com o link do app atual (`decidirAcessoACentral`, D-910).
- Sessão expirada (o Supabase não renova a sessão e o aparelho tinha uma sessão aberta) leva ao T-009 e, depois de entrar, volta para a mesma página. O `voltar` só aceita caminho interno da Central (ENG-172).
- Segundo fator (D-740): toda a equipe Máxima (consultor, gestor, diretoria e diretoria técnica) só passa do login com o código do app autenticador (TOTP nativo do Supabase Auth, sessão `aal2`). Sem app ligado, o T-004 mostra o QR code; o primeiro código certo liga o app e gera os 8 códigos de reserva (`central.gerar_codigos_de_reserva`). A regra fica em `decidirSegundoFator` no domínio.
- O código confirmado vale 12 horas no aparelho; com "Confiar neste aparelho por 30 dias", vale 30 dias (guardado no aparelho, por pessoa). Sair e entrar de novo sempre pede o código, porque a sessão nova começa só com a senha.
- Código errado mostra o que fazer e quantas tentativas restam; o 5º erro seguido (somando códigos do app e de reserva) encerra a sessão e leva a `/entrar?motivo=codigos_errados`.
- Código de reserva (`central.usar_codigo_de_reserva`) vale uma vez, desliga o app autenticador perdido e leva ao QR code para ligar outro, com códigos novos.
- Sair encerra a sessão no Supabase e neste aparelho; sem resposta em 3 segundos, encerra no aparelho e volta para `/entrar` (`plataforma/supabase/sessaoGuardada.ts`). A fila e as fotos do campo ficam.
- Sem internet para conferir o acesso (ou sem resposta em 5 segundos), o endereço do ícone (`/`) leva a `/campo` quando há perfil do campo guardado para a pessoa da sessão. Nas páginas internas, a falha oferece "Abrir o campo" e mantém o endereço. Nada além do campo abre sem conferência. O próprio `/campo` só usa o perfil guardado se for da pessoa da sessão deste aparelho; sem sessão, pede para entrar.

## Apps de IA (MCP, ADR 0011)

- **`/oauth/consentir`** (`telas/TelaConsentirAgente.tsx`): o Auth do Supabase manda para cá o `authorization_id` quando um app de IA pede para conectar.
  - A rota fica dentro do `PortaoDeAcesso`, então login e segundo fator já valem; fica fora da casca, na moldura de acesso.
  - Com sessão `aal2`, a tela confirma o segundo fator do pedido **antes** de abrir os detalhes (`abrirPedidoDeConexao`, D-1048), porque o Auth reaprova sozinho o app que já tinha consentimento.
  - Mostra o nome do app, o que ele vai poder fazer e para onde volta, com **Permitir** e **Recusar**.
- **Apps de IA conectados** (`componentes/AppsConectados.tsx`): cartão no perfil do consultor e no perfil da fazenda, só com dados do banco. Lista os apps (`listGrants`) e desliga na hora (`revokeGrant`).
- Portas `PedidosDeConexao` e `AppsConectados` em `@central/aplicacao`; adaptador `plataforma/supabase/conexoesDeAgenteSupabase.ts`, validado pelos contratos `conexaoDeAgente.ts`.
- Testes: `telas/TelaConsentirAgente.test.tsx` (portas em memória) e `plataforma/supabase/conexoesDeAgente.integracao.test.ts` (Auth local).

## Caminho (ENG-217)

Camadas completas: (a) regra de acesso e do segundo fator no domínio e (c) serviço externo de autenticação atrás das portas `Autenticador` e `SegundoFator`. Casos de uso em `@central/aplicacao`; adaptadores do Supabase em `src/plataforma/supabase/`, ligados em `src/app/composicao.ts`.

## Testes

- `telas/TelaEntrar.test.tsx`: cada critério da #345 com as portas em memória.
- `telas/TelaSegundaConfirmacao.test.tsx`: cada critério da #346 com as portas em memória.
- `supabase/tests/central_codigo_de_reserva.sql`: geração só com `aal2`, uso único, troca dos códigos e o app perdido desligado.
- `caminhos.test.ts`: página de volta e motivo.
- `tests/acesso/entrar.spec.ts` e `tests/acesso/segundaConfirmacao.spec.ts` (Playwright, `pnpm --filter @central/app test:e2e:acesso`): os mesmos critérios contra o Supabase local semeado; o código do app é calculado no teste (`tests/acesso/codigoDoAutenticador.ts`, RFC 6238).
