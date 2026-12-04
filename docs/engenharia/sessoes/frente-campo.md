# Frente CAMPO · estado da sessão

> Atualizado em 04/12/2026. Branch `feat/frente-campo` (base `b1921c16`), commits `03dbeda6` (WIP) e `5e801777` (fechamento da voz e da correção). Nada foi enviado à `main`.

## O que ficou real nesta sessão

- **Segurança #439 (D-054)**: a `main` já trazia a migration `20261203201000_central_protege_custo_do_insumo_e_do_suplemento_do_pan_d054.sql`, que revoga a leitura de `custo_kg` em `central.insumo_fazenda` e `central.pan_suplemento` para `authenticated` e expõe só `central.insumo_custo` e `central.pan_suplemento_custo` a quem vê R$. O teste `supabase/tests/central_estoque.sql` prova, perfil a perfil, que capataz, vaqueiro, suplementador, leitura e admin de outra fazenda recebem `42501` ao ler `custo_kg`, enquanto admin, gerente, dono e consultor leem pela visão de custo.
- **D-055 · compra, venda e abate**: `decidirLancamento` bloqueia a aprovação do gerente nesses três tipos do campo; admin e consultor seguem podendo decidir. Há teste de negação no caso de uso e na Edge Function `decidir-lancamento`.
- **T-543 · aprovar e alocar transferência**: o caso de uso `decidirLancamento` aceita uma alocação e, quando ela muda o destino, grava uma transferência corrigida (evento novo, imutável) e rejeita o pedido original com motivo “Realocado no retiro de destino”. A tela `Gado chegando` lista os pedidos `aguardando_aprovacao`, mostra o lote, a origem e a soma, e deixa o aprovador distribuir as cabeças entre os pastos do retiro de destino. O botão só habilita quando a soma fecha. O resultado da transferência ganhou o estado **envio não confirmado** e o atalho para as pendências. O pasto de origem de uma transferência pendente fica bloqueado para novas transferências até a decisão.
- **Corrigir lançamento recusado**: a tela `T-592 · corrigir` deixou de ser só distribuição. Estoque (entrada, baixa, ajuste e batida), rebanho (nascimento, morte, pesagem, desmama, mudança de categoria, transferência, venda e abate), sanitário, tratos, avaliação de pasto, chuva e vedação agora mostram o motivo do servidor, abrem os campos que costumam ser recusados e reenviam sem duplicar. O descartar continua. Compra segue só com “Tentar de novo” (o caso B do Paper continua decisão do gerente na revisão).
- **T-591 · Como fazer**: a tela lê o POP vigente em `central.padrao_versao` + `central.padrao_documento` (`tipo = 'pops'`) e mostra os blocos reais (texto, passo e atenção) com a referência e a versão. Sem conteúdo cadastrado, mostra o estado vazio real **Nenhum POP cadastrado**; sem sinal, mostra o aviso de que o guia precisa de sinal. O `GUIAS_DE_EXEMPLO` foi removido; aguarda decisão do dono sobre o conteúdo dos guias.
- **T-520 · PDF da ficha da batida**: nova Edge Function `ficha-da-batida` monta o PDF no molde do PDF de entrega (fontes, folha, cores e blocos de `pdf-da-entrega`), com suplemento, fórmula, sacos, ingredientes, total, observação, responsável e linha de assinatura. A tela da batida baixa a ficha e avisa quando está sem sinal.
- **T-590 · Voz**: sem provedor de voz configurado, a tela mostra **Indisponível: falta configurar o provedor de voz** e não grava áudio nem inventa transcrição. O adaptador de áudio e a fila continuam atrás da porta `TranscritorDaVoz`, prontos para quando o provedor existir. O exemplo `transcritorDaVozExemplo` e as telas simuladas foram removidos. Aguarda decisão do dono sobre o provedor.
- **Lacunas do Paper no domínio/tela**: desmama com **apartação** e **lote novo** (campo opcional `novoNome` no payload de desmama, retrocompatível), **capim**, **tipo** e **% de área** na avaliação de pasto, motivo **Outro** na vedação, **época do ano** no subtítulo da avaliação, **cocho N de M** no lançar e agrupamento visual das paradas por pasto na rota.
- **T-510 + T-511 no tablet (1024 px)**: a lista de cochos e o formulário da próxima parada aparecem lado a lado a partir de 1024 px; no celular continua uma coluna.

## Tabela tela × situação

| Tela | Situação | Observação |
|---|---|---|
| T-500 Grade de módulos | real | sem mudança |
| T-501 Faixa de sincronização | real | sem mudança |
| T-502 Pronto para o campo | real | sem mudança |
| T-510 Cochos do retiro | real | ganhou a coluna do formulário no tablet |
| T-511 Lançar distribuição | real | subtítulo “Pasto · cocho 1 de 2” |
| T-512 Rota do dia | real | paradas agrupadas por pasto |
| T-513 Retroativo | real | sem mudança |
| T-520 Batida | real | ficha em PDF pela Edge Function |
| T-530 Entrada de estoque | real | correção de recusado |
| T-531 Baixa de estoque | real | correção de recusado |
| T-532 Contagem | real | correção de recusado |
| T-540 Rebanho | real | atalho “Gado chegando” para quem aprova |
| T-541 Nascimento | real | correção de recusado |
| T-542 Morte | real | correção de recusado |
| T-543 Transferência | real | aprovar/alocar, envio não confirmado e pasto bloqueado |
| T-544 Pesagem | real | correção de recusado |
| T-545 Compra, venda e abate | real | venda/abate corrigem; compra só tenta de novo |
| T-546 Desmama e categoria | real | apartação e lote novo |
| T-550 Avaliação de pasto | real | capim, tipo e % de área; época no subtítulo |
| T-551 Chuva | real | correção de recusado |
| T-552 Vedação | real | motivo Outro |
| T-560 Sanitário | real | correção de recusado |
| T-570 Tratos | real | correção de recusado |
| T-580 Ações | real | sem mudança |
| T-590 Voz | aguarda decisão do dono | sem provedor configurado; sem gravação simulada e sem exemplo |
| T-591 Como fazer | real quando há POP; sem conteúdo, aguarda decisão do dono | vazio real; guias de exemplo removidos |
| T-592 Pendências | real | correção para todos os tipos acima |

## Validação por perfil

Validação feita no navegador (Playwright, 6 perfis) contra o projeto Supabase de teste `znbkwjirbxcnujlgzkfa`, com `apps/central/.env.local` e a flag do campo ligada. Cada célula é o resultado de abrir a rota com o perfil: `ok` = tela abriu sem erro; `sem permissão` = a tela explicou a falta de permissão. Nenhuma tela mostrou erro de página ou HTTP ≥ 400.

| Tela | capataz | vaqueiro | suplementador | gerente | admin | leitura |
|---|---|---|---|---|---|---|
| Grade | ok | ok | ok | ok | ok | ok |
| T-502 | ok | ok | ok | ok | ok | ok |
| T-592 | ok | ok | ok | ok | ok | ok |
| T-510 | ok | ok | ok | ok | ok | ok |
| T-530 | ok | ok | ok | ok | ok | ok |
| T-540 | ok | ok | ok | ok | ok | ok |
| T-543 aprovar | sem permissão | ok | ok | ok | ok | ok |
| T-550 | ok | ok | ok | ok | ok | ok |
| T-560 | ok | ok | ok | ok | ok | ok |
| T-570 | ok | ok | ok | ok | ok | ok |
| T-580 | ok | ok | ok | ok | ok | ok |
| T-590 | ok | ok | ok | ok | ok | ok |
| T-591 | ok | ok | ok | ok | ok | ok |

As quatro Edge Functions do campo publicadas responderam **401** sem sessão: `decidir-lancamento`, `ficha-da-batida`, `registrar-eventos` e `guardar-foto`. O teste de negação do gerente em compra/venda/abate está no caso de uso e na Edge Function (`deno test`, 403). A gravação positiva não foi executada no banco de teste para não criar eventos de campo fora do prefixo QA; a idempotência e a gravação única estão cobertas por `banco:testar` e pelos testes de `lancamentosNoServidor`.

## Gravação positiva no banco de teste (04/12/2026)

Tudo foi feito no projeto `znbkwjirbxcnujlgzkfa` com o prefixo `QA-campo-2026-12-04` nos campos livres.

| Item | O que foi feito | Conferência |
|---|---|---|
| Distribuição pela tela | capataz lançou no C-09 com observação `QA-campo-2026-12-04 distribuicao` | evento `01a24214-5be8-7d7e-96d3-284448e9b5e5`, situação `aceito`, 1 linha |
| Idempotência | a mesma remessa foi reenviada para `registrar-eventos` com o mesmo id | resposta `repeticao: ja_gravado`; `select count(*)` continuou 1 |
| Estoque | suplementador fez entrada de 1 kg de Adubo NPK com observação `QA-campo-2026-12-04 estoque entrada` | evento `01a24215-98b6-7a57-bf23-6492865fa2f7`, 1 linha |
| Modo avião | capataz lançou no C-10 offline (`Sem sinal · 1 no aparelho`), voltou o sinal e sincronizou | evento `01a24216-2b04-7962-b452-50bf4f548e97`, 1 linha |
| Foto | bucket `campo-fotos` já existia (privado); `guardar-foto` gravou JPEG de teste no evento offline | `central.evento_foto` id `01a24216-0000-7000-8000-0000000000f1` e objeto no bucket |
| Aprovação | venda criada pelo capataz ficou `aguardando_aprovacao`; gerente recebeu 403; admin aprovou; ajuste de estoque criado pelo gerente foi aprovado pelo admin | venda `362bc62e-...`, ajuste `8a958c52-...`, ambos `aceito`; gerente 403 `acao_fora_do_perfil` |
| 360 px | 13 rotas medidas em viewport 360 × 800 | `scrollWidth = clientWidth = 360` em todas; sem rolagem horizontal |
| 360 px visual | capturas de distribuição, rebanho, sanitário e voz | layout de uma coluna, textos quebrados sem corte |

A venda aprovada pelo admin para provar a decisão foi compensada por uma compra de 1 cabeça (`321e4546-2621-49d5-b4da-0fa609eef411`, GTA `QA-campo-2026-12-04 reposicao venda`); o lote Bezerros desmamados voltou a 260 cabeças. O histórico tem os dois eventos; nenhum registro do seed foi editado por UPDATE/DELETE.

Consultas usadas:

```sql
select id, tipo, situacao, payload
from central.evento
where fazenda_id = '5eed0003-0000-4000-8000-000000000001'
  and (payload->>'observacao' like 'QA-campo-2026-12-04%'
    or payload->'detalhes'->>'observacao' like 'QA-campo-2026-12-04%'
    or payload->>'gta' like 'QA-campo-2026-12-04%'
    or payload->>'motivo' like 'QA-campo-2026-12-04%')
order by registrado_em;

select count(*) from central.evento
where id = '01a24214-5be8-7d7e-96d3-284448e9b5e5';

select id, fazenda_id, evento_id, caminho
from central.evento_foto
where id = '01a24216-0000-7000-8000-0000000000f1';

select id, name from storage.buckets where id = 'campo-fotos';
```

## O que não foi validado

- O MCP do Paper abriu nesta sessão: a pranchetas T-543 (aprovar e alocar), T-520, T-590, T-591, T-550, T-552, T-546, T-511 e o tablet T-510+T-511 foram conferidos no arquivo Central Máxima, página `03 · Campo`. A tela “Gado chegando” foi construída com os textos e a estrutura da prancheta; a lista de pedidos é uma adaptação para o app real (o Paper mostra um pedido por tela).
- O runtime de Edge Functions do Supabase local continua não subindo nesta VPS. A ficha da batida foi testada com `deno test` (2 cenários) e o `fichaDaBatida` compila em `deno task verificar`; o caminho HTTP completo não foi exercitado no navegador.
- A gravação real de áudio não foi exercitada em navegador com microfone nesta sessão. Sem provedor de voz configurado, a tela fica no estado indisponível; o adaptador `MediaRecorder` e a fila existem atrás da porta para quando o provedor for ligado.
- A aprovação com alocação foi testada no caso de uso em memória e na tela (render + soma); o caminho HTTP `decidir-lancamento` com `alocacao` não foi rodado contra o banco local porque o runtime de funções não sobe. O contrato foi coberto pelo Deno check.
- O perfil que aprova é admin/gerente (matriz D-058). A prancheta fala em “capataz do retiro de destino”; a matriz e a D-055 não dão essa permissão ao capataz. Foi adotada a opção segura (admin/gerente) e a dúvida está registrada abaixo.

## Dúvidas para o dono

1. **Quem aprova a transferência**: a prancheta T-543 mostra o capataz do retiro de destino aprovando e alocando; a matriz D-058 e a D-055 dão a aprovação ao admin/gerente. A implementação seguiu a matriz (admin/gerente). Se o capataz do destino deve aprovar, é preciso mudar a matriz/autorização.
2. **Alocação que muda o destino**: para respeitar o livro de eventos imutável (D-709), a aprovação com alocação grava uma transferência corrigida e rejeita o pedido original. O histórico mostra os dois eventos. Se o dono preferir editar o evento original, isso contraria a imutabilidade.
3. **Pasto bloqueado por transferência pendente**: foi bloqueado o pasto de **origem** enquanto o pedido não é decidido. Se o bloqueio deve ser o pasto de destino, a regra muda.
4. **Compra recusada**: ficou sem edição de campos (só “Tentar de novo”), porque a compra mexe em lote novo/pasto e o caso B do Paper é decisão do gerente. Confirmar se a compra deve entrar na correção do caso A.
5. **Voz**: a transcrição continua de exemplo e o áudio real fica só no aparelho. Confirmar quando entra o serviço de transcrição e se o áudio deve subir para o servidor.
6. **`novoNome` na desmama**: o campo opcional foi acrescentado ao payload 3 para permitir lote novo sem quebrar eventos antigos. Se o dono quiser versionar o payload, é uma decisão de contrato.

## Como repetir os testes

```sh
pnpm install --frozen-lockfile
pnpm exec tsc -b
pnpm exec eslint --max-warnings 0 apps/central/src/funcionalidades/campo apps/central/src/plataforma/campo packages/dominio/src/campo packages/aplicacao/src/campo packages/contratos/src/campo supabase/functions/ficha-da-batida supabase/functions/_compartilhado
pnpm exec prettier --check <arquivos mexidos>
pnpm exec vitest run --root packages/dominio --maxWorkers=2
pnpm exec vitest run --root packages/aplicacao --maxWorkers=2
cd apps/central && pnpm exec vitest run src/funcionalidades/campo src/plataforma/campo --maxWorkers=2
CENTRAL_BANCO_PROJETO=central-frente-campo CENTRAL_BANCO_DESLOCAMENTO=7000 pnpm banco:subir
CENTRAL_BANCO_PROJETO=central-frente-campo CENTRAL_BANCO_DESLOCAMENTO=7000 pnpm banco:testar
CENTRAL_BANCO_PROJETO=central-frente-campo CENTRAL_BANCO_DESLOCAMENTO=7000 pnpm banco:derrubar
cd supabase/functions && deno task verificar && deno task testar
```

Resultados reais desta sessão: `tsc -b` verde; eslint da área verde; prettier dos arquivos mexidos verde; comandos pesados rodados com `flock /var/lock/central-pesado.lock`; `@central/dominio` 1600 testes verdes; `@central/aplicacao` 469 testes verdes (inclui a negação do gerente em compra/venda/abate); app campo 100 testes verdes; `banco:testar` com todos os cenários verdes (incluindo `central_estoque` e `central_campo`); Deno 3 arquivos de teste (10 passos, com a negação do gerente) verdes na área do campo; `deno task verificar` verde. O banco local `central-frente-campo` foi derrubado ao terminar.

Fontes: as 22 ocorrências de `text-sm`, `text-xs` e `text-[13px]` a `text-[15px]` em `TelaProntoParaOCampo`, `TelaMenuDoCampo`, `FaixaDeSincronizacao`, `TileDoCampo`, `SeloDaFila`, `FilaDeFotos` e `CartaoDaPendencia` foram trocadas por `text-base` (16 px), conforme o `DESIGN.md`. A conferência visual em 360 px não foi repetida nesta rodada. Observações de revisão: nenhum `as` foi usado nos arquivos novos/alterados (só `as const` e aliases de importação); os arquivos criados ou reescritos nesta sessão não usam fonte abaixo de 16 px. Arquivos antigos que já usavam `text-sm`/`text-[15px]` na `main` (por exemplo `TelaMenuDoCampo`, `TelaProntoParaOCampo` e `FaixaDeSincronizacao`) foram deixados como estavam.
