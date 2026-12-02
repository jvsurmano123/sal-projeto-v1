# Funcionalidade · acesso

Entrar na Central com o e-mail e a senha do app atual (T-002), conferir o acesso antes de abrir qualquer página e mostrar os estados de acesso (T-009). Tarefa #345, épico #305.

## Telas e pranchetas (Paper, página 08 · Fazenda e acesso)

| Arquivo                    | Prancheta                                                                                                                             | O que mostra                                                                                                                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `telas/TelaEntrar.tsx`     | T-002 (conteúdo) na moldura da tela de entrar no PC refeita pelo dono ("T-001 · Entrar com celular · PC", v2) e na do celular (D-888) | E-mail, senha com Mostrar/Esconder, Entrar (carregando "Entrando…"), erros com o que fazer; com `?motivo=sessao_expirada`, o título do T-009 "Precisamos confirmar que é você"                                                                         |
| `telas/PortaoDeAcesso.tsx` | T-009                                                                                                                                 | Envolve todas as rotas da Central: carregando (esqueleto), falha ao conferir (com "Tentar novamente"), sem sessão → `/entrar`, sessão expirada → `/entrar?motivo=sessao_expirada&voltar=…`, sem papel na equipe Máxima → "Seu acesso é pelo app atual" |

## Regras

- No núcleo, só e-mail e senha (D-832, D-924); o celular (D-314) fica para a fase do campo.
- Quem tem papel ativo na `central.equipe_maxima` entra; quem não tem vê o T-009 com o link do app atual (`decidirAcessoACentral`, D-910).
- Sessão expirada (o Supabase não renova a sessão e o aparelho tinha uma sessão aberta) leva ao T-009 e, depois de entrar, volta para a mesma página. O `voltar` só aceita caminho interno da Central (ENG-172).
- Sair encerra a sessão no Supabase (e, sem rede, ao menos no aparelho) e volta para `/entrar`.

## Caminho (ENG-217)

Camadas completas: (a) regra de acesso no domínio e (c) serviço externo de autenticação atrás da porta `Autenticador`. Casos de uso em `@central/aplicacao`; adaptadores do Supabase em `src/plataforma/supabase/`, ligados em `src/app/composicao.ts`.

## Testes

- `telas/TelaEntrar.test.tsx`: cada critério da #345 com as portas em memória.
- `caminhos.test.ts`: página de volta e motivo.
- `tests/acesso/entrar.spec.ts` (Playwright, `pnpm --filter @central/app test:e2e:acesso`): os mesmos critérios contra o Supabase local semeado.
