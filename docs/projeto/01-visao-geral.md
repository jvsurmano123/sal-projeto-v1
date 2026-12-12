# 01 — Visão geral

## 1. O produto

**Máxima Agronegócios** é um **PWA (Progressive Web App) de operação e gestão de fazenda de pecuária
de corte**. Nome de pacote: `sal-distribuic-a-o` (`package.json:2`); o manifest PWA se chama
"Máxima Agronegócios" / "Máxima" (`vite.config.ts:49`); o `<title>` da página é
"Máxima Agronegócios | Controladoria" (`index.html:16`).

Segundo a documentação de arquitetura do próprio repositório (`docs/arquitetura.md:10`), as funções
centrais são:

> "PWA de operação de fazenda de gado: distribuição de sal/suplemento no cocho, pastos e retiros,
> lotes e rebanho (nascimento, morte, transferência entre pastos com aprovação), fabricação e estoque
> de suplemento, confinamento, reposição e relatórios. Funciona **offline no campo** (dias sem sinal)
> e sincroniza quando a rede volta."

## 2. Problema de negócio

O cenário que orienta toda a arquitetura é o do **peão/capataz no pasto, sem sinal**. A própria
documentação do "pacote de campo" descreve: "o peão conecta uma vez na sede, vai para o pasto e
trabalha DIAS sem sinal" (`supabase/migrations/0040_rpc_pacote_de_campo.sql:12-14`).

Duas dores concretas:

1. **Registro no campo sem rede.** O app precisa permitir lançar abastecimento, morte, nascimento,
   transferência, batida de suplemento etc. mesmo offline, sem perder o dado.
2. **Consistência quando a rede volta.** Vários aparelhos podem ter lançado em paralelo; o sistema
   não pode duplicar lançamentos nem deixar o estoque/rebanho mentir. Daí a **outbox** com
   idempotência (o id do item da outbox é a chave de idempotência) e os **efeitos otimistas** na tela.

O resultado é um app **offline-first**: leitura por um *pacote de campo* gravado no aparelho e
escrita por uma *fila de saída* (outbox) que envia quando há rede.

## 3. Público-alvo e papéis

Os usuários são pessoas de fazenda. Há **seis papéis**, definidos em `src/types/index.ts:20` e
`src/features/auth/permissoes.ts:12-19`:

| Papel | Quem é | O que faz no sistema |
|---|---|---|
| `admin` | Administrador da fazenda | Acesso total: equipe, convites, configurações da fazenda, exclusões destrutivas, desarquivamento. |
| `controller` | Controladoria | Gestão, relatórios, plano tático, edição de estoque e fabricação. |
| `foreman` | Capataz | Operação — mas só dos **retiros aos quais está vinculado** em `retiro_capatazes`. |
| `cowboy` | Vaqueiro | Operação básica: campo, rebanho, transferência. |
| `supplementer` | Suplementador/distribuidor | Campo e suplementos; **não** transfere gado. |
| `viewer` | Leitor | Papel declarado no tipo, mas **sem uso** nas permissões de rota (ver `10-pontos-de-atencao.md`). |

A **matriz de papéis por rota** está em `src/features/auth/permissoes.ts:57-76` (`PAPEIS_POR_ROTA`) e
é a fonte da verdade para o guard de navegação. Detalhes em `03-arquitetura.md` (§ autenticação) e
`04-funcionalidades.md` (tabela de rotas).

## 4. Principais fluxos de uso

1. **Antes de sair para o campo** (`/pronto-para-o-campo`). O app avalia se o aparelho está pronto
   (`src/features/field/lib/statusDoAparelho.ts`) — pacote de campo baixado recentemente, app
   instalado, service worker ativo — e mostra o que falta.
2. **Modo Campo** (`/campo`). Fluxo de 3 passos: escolher **retiro** → iniciar **rota** → registrar
   **abastecimento por lote**. É a tela mais offline do app: lê do banco local e grava sempre pela
   outbox. Calcula a meta de sacos do lote e nunca "chuta" 30 kg se a fazenda não tiver `bag_weight_kg`.
3. **Rebanho** (`/rebanho`). Lotes, nascimentos e arquivados. Lê do banco local, aplica efeitos
   otimistas de itens ainda na outbox e marca lotes com lançamento pendente/problema.
4. **Transferência** (`/transferencia`). Assistente de 3 etapas (origem → destino → revisão). A
   criação vai **sempre pela outbox**; dependendo dos destinos, o servidor soma, move ou cria lote e
   pode exigir **aprovação** do capataz do retiro de destino (`/aprovacoes`).
5. **Gestão e relatórios** (`/dashboard`, `/historico`, `/pastagens-analytics`). KPIs (sacos, kg,
   pastos atendidos), gráficos e exportação em PDF/Excel.
6. **Suplementos** (`/suplementos`, `/fabricacao`, `/estoque`). Cadastro de suplementos e fórmulas,
   batidas (fabricação) e controle de insumos/estoque.
7. **Confinamento, Reposição e Plano tático** (`/confinamento`, `/reposicao`, `/plano-tatico`).
   Lançamentos mensais por retiro e cronograma de abates/entradas planejadas.
8. **Pendências** (`/pendencias`). Visão única dos itens da outbox — "N aguardando envio · N com
   problema" — com ações de tentar de novo, corrigir, descartar e exportar.
9. **Equipe** (`/usuarios`). Convites, cargos e vínculo de capatazes a retiros (exige internet).

O mapa completo de rotas, com papéis e arquivos, está em `04-funcionalidades.md`.

## 5. Posicionamento de produto / evolução

Há um plano explícito, registrado em ADR, de **evoluir este app** (o "Sal") para uma **"Central
Máxima"** de consultoria e de **absorver o "Painel Máxima"**
(`docs/adr/0004-central-maxima-evoluir-o-sal.md`; `docs/arquitetura.md`; `docs/arquitetura-painel.md`).

- A decisão registrada é a **Opção A**: criar um contexto novo `src/features/consultoria/`
  reaproveitando a casca (auth, layout, PWA, outbox, design system) sem mexer nas telas atuais
  (`docs/adr/0004-central-maxima-evoluir-o-sal.md:27-33`). **Esse contexto ainda não existe no código**
  — é só decisão registrada.
- O **tenancy atual é 1 usuário ↔ 1 fazenda**, incompatível com o consultor multifazenda; mudar isso é
  caro (30 tabelas, ~37 funções `SECURITY DEFINER`, ver `05-modelo-de-dados.md`). A decisão foi não
  mexer agora (`docs/adr/0004`).
- O **Painel Máxima** tem banco inacessível ao time, RLS desconhecida e código sem testes; a
  orientação é **não copiar código** dele (`docs/arquitetura-painel.md`).

Também há um milestone de **correção visual** em andamento ("v1.1 Design & Layout Fix", em
`.planning/PROJECT.md`), cujo objetivo é corrigir layout/responsividade/tema das telas seguindo
`DESIGN.md`.
