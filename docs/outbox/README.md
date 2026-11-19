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
| `armazem*.ts` | Onde os itens ficam (tabelas `outbox`/`outbox_meta` do banco local `sal-campo`; memória nos testes). |
| `bancoLocalSalCampo.ts` | Liga a fila e os efeitos otimistas ao banco local, por escopo. |
| `ligar.ts` | Registra executores e migradores, liga o pacote de campo e inicia a outbox (`App.tsx`). |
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
  usuário tentar de novo, corrigir ou descartar. A tela de Pendências também
  oferece essas três ações a itens ainda em espera com `tentativas > 0`.

## Ordem

FIFO estrito por `seq`. Um item em espera (backoff de erro temporário) **segura
os seguintes**: nada passa na frente. Mas a espera tem teto: na
`MAX_TENTATIVAS_TEMPORARIO`-ésima falha temporária (8, ~2 h de backoff) o item
vai para `falhou` ("Pendências com problema"), deixa de segurar a fila e os
seguintes sobem. Offline (`sem-rede`/`sem-sessao`) não conta tentativa, então
ficar sem sinal nunca esgota o teto. Antes de cada passe, sem internet ou sem
sessão, nada é enviado.

## Dono da fila (escopo por usuário e fazenda)

Cada item guarda `usuarioId` e `farmId`. A fila é **escopada** pela identidade de quem está logado
(`definirIdentidadeOutbox`): só os itens desse usuário/fazenda são enviados, listados, contados,
exportados, descartados, corrigidos e entram na visão otimista. Itens de outra identidade ficam
**congelados** (nada os envia, conta ou mostra) e voltam quando o dono volta. Sem ninguém logado
(identidade `null`) a fila fica parada. Itens antigos **sem dono** (migrados de versões anteriores)
também não sobem sozinhos: a tela de Pendências oferece "Assumir como meus"
(`adotarItensSemDono`). Sem identidade nunca configurada (`criarOutbox` puro, testes) a fila não é
filtrada.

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
| `temporario` | `ErroTemporario`, `CONFLITO_TENTE_NOVAMENTE`, 5xx | `tentativas + 1`, backoff 30 s × 2ⁿ (teto 30 min, +até 10%), para o passe (fila parada). Na 8ª tentativa (`MAX_TENTATIVAS_TEMPORARIO`) vai para `falhou` com "Não foi possível enviar depois de 8 tentativas. Último motivo: <motivo do último erro>", preserva `tentativas` e a fila segue |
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
`lote_removido` e `estoque_insumo` (baixa de `current_stock`, em kg, da batida
de fabricação). O núcleo:

- **calcula a visão** com `aplicarVisaoOtimista(lotes)` e
  `pastosAbastecidosPendentes(data)` a partir dos itens não enviados (inclusive
  `falhou`). Use isso nas telas **e nas validações** (morte, transferência…);
- **grava no banco local** `sal-campo` (`src/lib/bancoLocal.ts`), na linha do
  **escopo de quem lançou** (`${farmId}:${usuarioId}`): o efeito vai para a
  linha e o id do item entra em `_pendentes` ("aguardando envio"). A visão
  ignora itens já presentes em `_pendentes`, então nunca conta duas vezes. Ao
  subir, o id sai de `_pendentes` (o valor fica: o servidor fez o mesmo); ao
  descartar, o efeito é desfeito.

O escopo vem de `farmId` + `usuarioId` do item. Quando o fluxo não passa o
usuário, a outbox usa quem está logado (`definirIdentidadeOutbox`, chamado no
`App.tsx`), desde que seja da mesma fazenda. Item sem escopo não grava efeito
(só a visão calculada vale para ele).

`pasto_abastecido` **não** grava linha em `distribuicoes`: relatórios e gráficos
leem essa tabela e uma linha incompleta apareceria neles. Os pastos abastecidos
pendentes saem só da visão calculada.

### Pacote de campo

`ligarBancoLocal()` (em `ligar.ts`) registra no banco local:

- `definirReaplicadorOtimista`: dentro da transação em que o pacote de campo
  troca as linhas do escopo pelas do servidor, os efeitos dos itens ainda não
  enviados desse escopo são aplicados de novo (morte pendente volta a
  descontar do lote, batida pendente volta a baixar o estoque). Só usa
  tabelas do próprio banco da transação.
- `definirContadorDePendencias`: pendências do escopo (`aguardando`,
  `comProblema`) contadas na fila.

### Descartar e corrigir: transação única (#57)

No app a fila (`outbox`) e as linhas dos efeitos (`lots`, `distribuicoes`,
`supplement_ingredients`) vivem no mesmo banco `sal-campo`. Por isso `descartar`
e `corrigir` rodam numa **única transação** (`armazem.transacaoComEfeitos`):
remover/atualizar o item e desfazer/aplicar o efeito andam juntos. Se o desfazer
falhar, ou o app cair no meio, nada muda (item e efeito continuam como eram) e o
erro chega ao usuário. Quando fila e efeitos estão em bancos separados (testes),
vale o caminho antigo, com compensação (recria o item e refaz o efeito).

O reaplicador do pacote de campo também faz uma faxina: id de item que não está
mais na fila sai de `_pendentes` (e de `_aplicado`/`_desfazer`). O saldo da linha
não é mexido (o item pode ter sido enviado ou descartado; a linha não diz qual).

Conjunto que o pacote **não** traz (ex.: `supplement_ingredients` com o
servidor de volta na 0040) mantém as linhas como estavam, com `_pendentes`; por
isso o reaplicador não desconta de novo. Sem a linha no aparelho (pacote que
nunca trouxe o estoque), `estoque_insumo` não faz nada.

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

A fila da primeira versão da outbox (banco próprio `maxima_outbox`) entra por
um migrador também (`migracao/bancoOutboxAntigo.ts`): mesmos ids, mesmo estado
("com problema" continua com problema) e as dependências que ainda fazem
sentido; o banco antigo é apagado no fim.

`ler` NÃO apaga nada. O núcleo lê **todas** as filas, grava na ordem de
`criadoEm` (itens de fila de falhas, com `falhou`, já entram em `falhou`) e só
então chama `limpar` de cada uma. Se alguma leitura ou gravação falhar, nada é
limpo e a migração roda de novo na próxima abertura; os ids já migrados ficam
anotados (`outbox_meta`, chave `migrados`), então não duplica nem reenvia o que
já subiu.
