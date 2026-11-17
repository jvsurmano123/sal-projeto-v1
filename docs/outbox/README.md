# Outbox única de escrita offline

Todo lançamento que precisa chegar ao servidor (abastecimento, transferência,
morte, nascimento, lote, suplemento, batida, confinamento, reposição) vira um
**item da outbox**, gravado no aparelho **antes** de qualquer tentativa de
envio. O peão pode lançar por dias sem sinal: quando a rede volta, tudo sobe em
ordem, sem perder, sem duplicar e sem travar.

Código: `src/lib/outbox/`. A API pública é só o que `index.ts` exporta.

| Arquivo | Papel |
|---|---|
| `tipos.ts`, `erros.ts` | Contrato (item, executor, efeito otimista, migrador, erros). |
| `index.ts` | API pública e a instância única do app. |
| `processador.ts` | Núcleo: `criarOutbox(...)` com todas as operações. |
| `armazem*.ts` | Onde os itens ficam (Dexie `maxima_outbox`; memória nos testes). |
| `classificacao.ts` | Classifica erros (sem-sessão, sem-rede, temporário, permanente). |
| `ambiente.ts` | Há internet? Há sessão? Que horas são? |
| `trava.ts` | Só uma aba processa por vez (`navigator.locks`). |
| `otimista.ts` | Efeitos otimistas (banco local e visão calculada). |

## Item e estados

Cada item tem `id` (uuid, também a **chave de idempotência** enviada ao
servidor), `seq` (ordem global), `tipo`, `payload`, `estado`, `tentativas`,
`proximaTentativa`, `erro`, `dependeDe`, `cria`/`usa`.

```
            enfileirar
                │
                ▼
          ┌──────────┐  executor ok   (sai da fila)
          │ pendente │ ─────────────▶ ✔
          └──────────┘
             ▲    │ passe
             │    ▼
             │ ┌──────────┐ erro permanente ┌────────┐
             └─│ enviando │───────────────▶ │ falhou │ ── tentarDeNovo / corrigir ──▶ pendente
   sem-rede,   └──────────┘                 └────────┘ ── descartar ──▶ (some, com dependentes)
   sem-sessão,
   temporário
```

- `enviando` só existe durante o envio. Se o app fechar no meio, ao abrir de
  novo o item volta a `pendente` e é reenviado com o **mesmo id**.
- `falhou` **nunca some sozinho**: fica em "Pendências com problema" até o
  usuário tentar de novo, corrigir ou descartar.

## Ordem

FIFO estrito por `seq`. Um item em espera (backoff de erro temporário) **segura
os seguintes**: nada passa na frente. Antes de cada passe, sem internet ou sem
sessão, nada é enviado.

## Dependências

`dependeDe` lista itens que precisam subir antes. Vem de duas fontes:

- **explícita** (`enfileirar(tipo, payload, { dependeDe })`);
- **automática**: o executor declara `entidadesCriadas` (ex.: id do lote criado
  offline) e `entidadesUsadas` (ex.: `lot_id` da morte). Ao enfileirar, o novo
  item passa a depender de todo item ainda na fila que **cria** algo que ele
  **usa**.

Se um item vai para `falhou`, só os seus dependentes (direta ou
indiretamente) ficam **bloqueados** (`bloqueadoPor` na listagem); os demais
seguem. `descartar` remove o item e todos os dependentes.

## Erros

| Classe | Exemplos | O que acontece |
|---|---|---|
| `sem-sessao` | `ErroSemSessao`, `NAO_AUTENTICADO`, JWT expirado | volta a `pendente`, **não conta tentativa**, para o passe |
| `sem-rede` | `Failed to fetch`, aparelho offline | volta a `pendente`, **não conta tentativa**, para o passe |
| `temporario` | `ErroTemporario`, `CONFLITO_TENTE_NOVAMENTE`, 5xx | `tentativas + 1`, backoff 30 s × 2ⁿ (teto 30 min, +até 10%), para o passe |
| `permanente` | `ErroPermanente`, RLS, FK, tipo sem executor | `falhou` com mensagem em pt-BR, **segue com os próximos** |

Executores lançam `ErroPermanente(mensagem, codigo)` com a `message` da RPC (já
em pt-BR), `ErroTemporario` ou `ErroSemSessao`. Qualquer outro erro é
classificado por `classificarErroOutbox`.

## Disparos

`iniciarOutbox()` recupera itens `enviando`, migra as filas antigas e processa
quando: o aparelho fica `online`, o app volta a ficar visível
(`visibilitychange`), a cada 60 s com o app visível, ao enfileirar e quando um
backoff vence. Uma aba por vez processa (`navigator.locks`); as outras abas
ficam sabendo das mudanças pelo `BroadcastChannel('outbox')`. Quando algo
sobe, dispara `EVENTO_DADOS_ENVIADOS` em `window` para as telas re-buscarem.

`enfileirar` só rejeita se não conseguiu salvar: `ErroOutboxCheia` (5000
itens), `ErroSemEspaco` (menos de ~1 MB livre) ou tipo sem executor. O mesmo
`id` duas vezes devolve o item existente.

## Efeito otimista

Os executores **declaram** os efeitos (`efeitos(payload)`, função pura):
`animais_lote`, `pasto_abastecido`, `lote_novo`, `lote_alterado`,
`lote_removido`. O núcleo:

- **calcula a visão** com `aplicarVisaoOtimista(lotes)` e
  `pastosAbastecidosPendentes(data)` a partir dos itens não enviados (inclusive
  `falhou`). Use isso nas telas **e nas validações** (morte, transferência…);
- **grava no banco local** quando ele estiver ligado
  (`definirBancoLocalOutbox`): o efeito vai para a linha e o id do item entra
  em `_pendentes` ("aguardando envio"). A visão ignora itens já presentes em
  `_pendentes`, então nunca conta duas vezes. Ao subir, o id sai de
  `_pendentes`; ao descartar, o efeito é desfeito. Depois que o banco local
  regravar linhas com dados do servidor, chame `reaplicarEfeitosPendentes`.

Sem banco local (hoje), gravar/desfazer são no-op e só a visão calculada vale.

## Como adicionar um executor

```ts
import { ErroPermanente, ErroSemSessao, ErroTemporario, type Executor } from '@/lib/outbox';

export const executorMorte: Executor<{ lotId: string; quantidade: number }> = {
  tipo: 'morte',
  rotulo: 'Morte',
  descrever: (p) => `${p.quantidade} animal(is)`,
  async executar(p, item) {
    const { data, error } = await supabase.rpc('registrar_morte', {
      p_idempotency_key: item.id, // SEMPRE o id do item
      p_lot_id: p.lotId,
      p_quantidade: p.quantidade,
    });
    if (error) throw error; // o núcleo classifica
    if (!data.success) {
      if (data.code === 'NAO_AUTENTICADO') throw new ErroSemSessao(data.message);
      if (data.code === 'CONFLITO_TENTE_NOVAMENTE') throw new ErroTemporario(data.message, data.code);
      throw new ErroPermanente(data.message, data.code);
    }
  },
  entidadesUsadas: (p) => [p.lotId],
  efeitos: (p) => [{ tipo: 'animais_lote', loteId: p.lotId, delta: -p.quantidade }],
  validarCorrecao: (p) => (p.quantidade > 0 ? null : 'Informe pelo menos 1 animal.'),
};

registrarExecutores([executorMorte /* … */]);
```

Regras: `executar` precisa ser idempotente ("já processada" e 23505 em insert
com id do cliente contam como sucesso); sem `validarCorrecao` o item não é
editável na tela "Corrigir".

## Como adicionar um migrador (fila antiga)

```ts
const migradorMortes: MigradorFilaAntiga = {
  nome: 'IDB pending_mortality_queue',
  async ler() {
    const antigos = (await get('pending_mortality_queue')) ?? [];
    return antigos.map((a) => ({
      id: a.id, // o id antigo, se ele já era a chave de idempotência
      tipo: 'morte',
      payload: converter(a),
      criadoEm: Date.parse(a.createdAt),
    }));
  },
  async limpar() {
    await del('pending_mortality_queue');
  },
};
registrarMigradores([migradorMortes]);
```

`ler` NÃO apaga nada. O núcleo lê **todas** as filas, grava na ordem de
`criadoEm` (itens de fila de falhas, com `falhou`, já entram em `falhou`) e só
então chama `limpar` de cada uma. Se alguma leitura ou gravação falhar, nada é
limpo e a migração roda de novo na próxima abertura; os ids já migrados ficam
anotados (`outbox_meta`, chave `migrados`), então não duplica nem reenvia o que
já subiu.
