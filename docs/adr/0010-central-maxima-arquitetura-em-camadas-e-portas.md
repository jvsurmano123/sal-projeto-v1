# ADR 0010 · Central Máxima: arquitetura em camadas, portas e adaptadores

> Autor: Arquiteto · Data: 01/12/2026 · Status: **aceita** pelo dono em 01/12/2026 (D-899, D-900)
> Decisões de origem: D-704, D-705, D-713, D-718, D-720, D-722, D-730, D-734, D-899, D-900 no registro de decisões de produto (mantido no Traycer)
> Completa a [ADR 0006](0006-central-maxima-nucleo-de-dominio-compartilhado.md) (núcleo puro) e se apoia nas ADRs [0007](0007-central-maxima-livro-de-eventos.md) (livro de eventos), [0008](0008-central-maxima-sincronizacao-offline.md) (offline) e [0009](0009-central-maxima-modelo-de-acesso.md) (acesso). As regras verificáveis estão no [manual de engenharia](../engenharia/manual.md), seções 2.3, 2.4 e 4.1 (ENG-210 a ENG-233) e ENG-199.

## Contexto
A ADR 0006 decidiu que a regra de negócio mora num núcleo puro, compartilhado entre o celular, as Edge Functions e os testes. Ela não diz **como o resto do código conversa com esse núcleo**. Sem essa definição, cada agente vai inventar um jeito:
- tela que chama o banco local direto e repete uma validação "só para dar resposta rápida";
- Edge Function com regra própria, diferente da do celular;
- teste que depende da hora real ou de um banco de verdade e falha de vez em quando;
- interface "para o futuro" com uma única implementação (o que fere ENG-001).

A Central vai ser escrita por vários agentes em paralelo, e o dono revisa regra de negócio e tela (D-800). O código precisa ter **um formato só**, que qualquer agente copie e qualquer revisor reconheça. O dono pediu que esse formato siga as práticas de engenharia de nível sênior: **Clean Architecture, portas e adaptadores (arquitetura hexagonal), SOLID e DDD tático**, e que o código **não tenha comentários** (D-900).

## Opções consideradas
| Opção | Prós | Contras |
|---|---|---|
| **A. Camadas com portas e adaptadores, injeção manual, caminho direto para leitura e cadastro simples** | O mesmo caso de uso roda no celular offline, no servidor e no teste; troca de plataforma sem tocar na regra; teste rápido e determinístico; o formato é sempre o mesmo | Mais arquivos por funcionalidade com regra; exige disciplina e verificação automática das fronteiras |
| B. Camadas completas em tudo, inclusive leitura e cadastro simples | Uniformidade total | Burocracia: porta e caso de uso que só repassam dados; fere ENG-001 |
| C. Só o núcleo puro (ADR 0006); o resto livre por funcionalidade | Menos arquivos | Cada agente monta o fluxo de um jeito; regra volta a vazar para telas e functions; testes de fluxo dependem de banco |
| D. Camadas com framework de injeção de dependência (container, decorators) | Ligação automática | Dependência estrutural nova, mágica difícil de revisar, decorators fora do `erasableSyntaxOnly` (ENG-041), pior no Deno |

## Decisão
**Opção A.**

### 1. As quatro camadas e a regra de dependência
As setas significam "importa" e **só apontam para dentro**. Nenhuma camada interna conhece uma externa.

```text
   composicao ──────► adaptadores ──────► aplicacao ──────► dominio
   liga adaptadores    telas, Edge          casos de uso       entidades, objetos
   às portas, um       Functions, banco     e as portas        de valor, eventos,
   lugar por           local e fila,        que eles           regras puras e
   ambiente            Postgres, Sentry…    precisam           erros tipados
```

```text
          ENTRADA                                              SAÍDA
   tela React ───────────┐                          ┌──► banco local + fila de envio (celular)
   Edge Function (API) ──┼──► caso de uso ──► porta ┼──► Postgres pela Edge Function (servidor)
   MCP / IA ─────────────┘    (aplicacao)  (aplicacao) └──► em memória (teste)
                                   │
                                   ▼
                                dominio
```

| Camada | Onde mora | O que faz | O que não faz |
|---|---|---|---|
| `dominio` | `packages/dominio` (`@central/dominio`) | Entidades, agregados, objetos de valor, eventos e sua aplicação na foto atual, regras e cálculos puros, `autorizar`, erros tipados (`Resultado`) | Nada de I/O, plataforma, Zod, hora real ou id aleatório (ENG-011, ENG-023); **sem dependências** |
| `aplicacao` | `packages/aplicacao` (`@central/aplicacao`) | **Casos de uso** com nome de ação do negócio (`lancarDistribuicao`, `transferirLote`, `publicarPan`); **define as portas** que precisa; orquestra: autoriza, lê pelas portas, chama o domínio, grava pelas portas | Não calcula nem decide regra (isso é do domínio); não conhece Supabase, Dexie, React, Zod nem Deno; depende **só** do `dominio` |
| `adaptadores` | `apps/central/src/plataforma/`, `apps/central/src/funcionalidades/*/`, `supabase/functions/` (incluindo `_compartilhado/`) | **Saída**: implementam portas (banco local + fila offline, Postgres pelas Edge Functions, Sentry, voz, câmera, mapas, serviços externos D-720). **Entrada**: telas React (pelos hooks de `dados/`), Edge Functions da API `/v1`, MCP, IA. Validam com `@central/contratos` (Zod) tudo o que vem de fora | Nenhuma regra de negócio; só traduzem entre o mundo externo e os tipos do domínio |
| `composicao` | `apps/central/src/app/composicao.ts` (celular, produção), `apps/central/src/app/composicaoDeExemplo.ts` (celular, só testes e Storybook), `supabase/functions/_compartilhado/composicao.ts` (servidor), a função `montarCenario` de cada teste | Cria os adaptadores e os entrega às fábricas dos casos de uso. **Um lugar por ambiente**, por função comum, sem framework de injeção. A composição de produção não importa exemplo nem `@central/aplicacao/testes` | Nenhuma lógica além de ligar peças |

`@central/contratos` (Zod) e `@central/ui` (componentes do Paper) continuam como estão (ENG-010): contratos é usado pelos adaptadores de entrada para validar antes de chamar o caso de uso; a `aplicacao` não importa Zod.

**Por que `aplicacao` é um pacote separado, e não uma pasta dentro do `dominio`.** (1) O `dominio` continua com `"dependencies": {}` e sem nenhum conceito de I/O (ENG-011); portas como `RepositorioDeEventos` ou `FilaDeEnvio` são conceito de orquestração, não de regra. (2) A fronteira vira **fronteira de pacote**: o `package.json` da `aplicacao` só declara `@central/dominio`, e a ferramenta de fronteiras confere isso por caminho. (3) O celular e as Edge Functions importam os dois pacotes do mesmo jeito; os testes do domínio continuam rodando sem nenhuma porta. O custo é um pacote a mais no monorepo, que é pequeno.

### 2. Portas
Uma **porta** é um tipo TypeScript pequeno, **definido pela aplicação** com o vocabulário do glossário, que diz o que o caso de uso precisa do mundo externo. O adaptador implementa a porta; o caso de uso só conhece a porta.

| Porta | Para quê | Adaptador no celular | Adaptador no servidor | Versão de teste |
|---|---|---|---|---|
| `RepositorioDeEventos` | Registrar e buscar eventos do livro (ADR 0007) | banco local + fila de envio | Postgres (`central.evento`), com idempotência pelo id (ENG-090) | em memória |
| `LeitorDeCochos` | Ler o cocho, o lote que ele atende e a versão do lote | foto atual no banco local | foto atual no Postgres | em memória |
| `FilaDeEnvio` | Pegar pendências e marcar como enviadas ou recusadas (`enviarPendencias`) | fila própria (D-894) | — | em memória |
| `Relogio` | Instante atual | `Date.now()` do aparelho | `Date.now()` do servidor | relógio fixo |
| `GeradorDeId` | Novo id uuid v7 (ENG-020) | gerador uuid v7 | gerador uuid v7 | id fixo |
| `Notificador` | Avisar alguém (push, WhatsApp, e-mail; D-720) | — | adaptador do serviço, pela fila | em memória |

Regras das portas:
- **Pequenas**: até 5 operações; se crescer, divide (princípio I do SOLID).
- **Tipos do domínio** na entrada e na saída; nunca linha do banco, `Response`, tipo do Supabase ou do Dexie.
- **Relógio e id sempre por porta**, em todo caso de uso (ENG-216). O domínio recebe o **valor** (`agora`, `id`) já obtido pela porta, e continua puro.
- **Toda porta de plataforma** (banco, fila, rede, relógio, id, serviço externo) tem a versão de teste em `packages/aplicacao/src/testes/`. Por isso ela nunca é "interface com uma só implementação".
- **A mesma suíte de contrato** roda contra a versão de teste e contra o adaptador real (princípio L do SOLID).

### 3. O mesmo caso de uso no celular offline, no servidor e no teste
O caso de uso é uma **fábrica**: `criarLancarDistribuicao(dependencias)` devolve a função `lancarDistribuicao(comando)`. Cada ambiente chama a fábrica com os seus adaptadores, na sua composição.

| Ambiente | Quem chama | Adaptadores ligados | O que acontece |
|---|---|---|---|
| **Celular offline** | tela de campo, pelo hook de `dados/` | `LeitorDeCochos` e `RepositorioDeEventos` sobre o banco local; o repositório grava o evento e o põe na fila de envio | O evento nasce no aparelho com id, `dia_fato` no fuso da fazenda e a versão do lote (D-713). Funciona sem sinal |
| **Servidor** (API `/v1`, MCP, IA) | Edge Function, depois de validar com contratos e autenticar (ENG-171) | `LeitorDeCochos` e `RepositorioDeEventos` sobre o Postgres | O mesmo caso de uso, com a mesma regra, grava direto no livro de eventos |
| **Teste** | Vitest | adaptadores em memória, relógio fixo, id fixo | Roda em milissegundos, sem banco nem rede, sempre com o mesmo resultado |

Quando o evento criado no celular chega ao servidor pela fila, a Edge Function `registrar-eventos` usa o caso de uso `receberEventos`: confere idempotência pelo id (ENG-090), compara as versões conhecidas (ENG-091) e **revalida com a mesma regra do domínio** (`validarDistribuicao`) que o celular usou (ADR 0006, D-705). Nenhuma regra é escrita duas vezes.

### 4. Onde vive cada coisa no monorepo

```text
packages/
├── dominio/src/
│   ├── compartilhado/          Resultado, marca, ids, datas do dia da fazenda, unidades
│   ├── autorizacao/            autorizar (D-714)
│   ├── estrutura/              fazenda, retiro, pasto, curral, cocho
│   ├── rebanho/                Lote (agregado), composição, eventos do rebanho
│   ├── nutricao/               PAN, instrução de cocho, distribuição, fórmula, batida, fechamento de consumo
│   ├── estoque/                saldo, camadas FIFO, entrada, baixa, ajuste
│   ├── pastagem/               capacidade de suporte, lotação, vedação, avaliação
│   ├── sanitario/              calendário sanitário, aplicação
│   ├── planejamento/           plano tático, entradas planejadas, projeção de rebanho
│   ├── documento-versionado/   rascunho, publicar, versão, trava, entrega (D-724)
│   ├── acompanhamento/         visita, ação, alerta, saúde do cliente
│   ├── testes/                 fábricas de teste (criarLoteDeTeste, diaDeTeste…)
│   └── index.ts
├── aplicacao/src/
│   ├── compartilhado/portas.ts Relogio, GeradorDeId, RepositorioDeEventos, FilaDeEnvio, Notificador
│   ├── <contexto>/
│   │   ├── casos-de-uso/       um arquivo por ação: lancarDistribuicao.ts + lancarDistribuicao.test.ts
│   │   └── portas.ts           portas só deste contexto (LeitorDeCochos)
│   ├── testes/                 versões em memória de todas as portas
│   └── index.ts
├── contratos/                  esquemas Zod das bordas + tipos gerados do banco
└── ui/                         componentes do Paper
apps/central/src/
├── app/
│   ├── composicao.ts           liga adaptadores às portas no celular (produção)
│   ├── composicaoDeExemplo.ts  liga adaptadores de exemplo: só testes e Storybook
│   └── ProvedorDeCasosDeUso.tsx entrega os casos de uso às telas (useCasosDeUso)
├── plataforma/                 adaptadores de saída: banco-local/, fila/, leitura/, supabase/, sentry/, voz/, relogio.ts, ids.ts
└── funcionalidades/<funcionalidade>/
    ├── telas/  componentes/  formularios/
    └── dados/                  hooks: chamam casos de uso (useCasosDeUso) ou leem pelo plataforma/leitura (caminho direto)
supabase/functions/
├── _compartilhado/
│   ├── composicao.ts           liga adaptadores às portas no servidor
│   └── adaptadores/            Postgres, Sentry, serviços externos
└── <comando>/index.ts          adaptador de entrada: valida, autentica, chama o caso de uso, responde
```

Os contextos (`<contexto>`) são os mesmos em `dominio` e `aplicacao` e seguem as seções do `GLOSSARY.md`.

### 5. SOLID traduzido para a Central
Cada letra vira uma pergunta de revisão com verificação (manual, ENG-221 a ENG-225).

| Letra | No projeto | Exemplo do domínio |
|---|---|---|
| **S** · responsabilidade única | Um arquivo muda por um motivo só: um caso de uso por ação, uma regra por módulo | `instrucaoDeCocho.ts` muda quando muda a fórmula da instrução (D-083); `lancarDistribuicao.ts` muda quando muda o fluxo do lançamento. Juntos, mudariam por dois motivos |
| **O** · aberto/fechado | Variação nova entra como membro novo de uma união discriminada, e o `switch` exaustivo obriga a tratar; nada de `if` espalhado | Tipo de evento novo (`contagem_ajustada`, D-836) ganha o seu `aplicar` e uma entrada no mapa de aplicadores; os outros tipos não mudam |
| **L** · substituição | Toda implementação de uma porta passa na mesma suíte de contrato | O `RepositorioDeEventos` do banco local, o do Postgres e o em memória devolvem o mesmo resultado ao registrar o mesmo id duas vezes (idempotência, ENG-090) |
| **I** · segregação de interfaces | Portas pequenas; o caso de uso recebe só as portas que usa | `lancarDistribuicao` recebe `LeitorDeCochos`, e não um "repositório da fazenda" com 30 métodos |
| **D** · inversão de dependência | A aplicação define as portas e depende delas; os adaptadores dependem da aplicação, nunca o contrário | `lancarDistribuicao` importa o tipo `RepositorioDeEventos`; quem importa o Dexie é `plataforma/banco-local/`, e só a composição junta os dois |

### 6. DDD tático
- **Linguagem ubíqua**: tipos, funções, portas, casos de uso, eventos e erros usam os termos do `GLOSSARY.md` (ENG-003). Caso de uso tem o nome da ação que o usuário faz: `lancarDistribuicao`, nunca `salvarDados` ou `criarRegistro`.
- **Contextos delimitados**: as pastas de contexto (seção 4) seguem as seções do glossário. Um contexto usa outro só pelo `index.ts` dele, sem ciclos. Termo que muda de sentido entre contextos fica no glossário com o sentido de cada um (ex.: Distribuição × Entrega, D-403).
- **Agregados** guardam invariantes e só mudam pelas suas funções:
  - **Lote** (raiz) com a **Composição** (linhas por categoria × sexo × era × raça). Invariantes: cabeças de uma linha **nunca negativas**; linha zerada sai da composição; lote sem cabeças gera `lote_encerrado` (D-828); lote encerrado não recebe evento novo, só correção ou anulação (D-709); a `versao` sobe a cada evento aceito (D-713).
  - **Documento versionado** (D-724): uma só versão publicada vigente; rascunho com trava de um usuário (D-208); versão publicada não muda.
  - **Saldo de estoque**: saldo nunca negativo sem o evento de ajuste; consumo pelas camadas FIFO (D-309, D-823).
- **Objetos de valor**: tipos marcados, criados por construtora que valida e devolve `Resultado` (ENG-021): `DiaDaFazenda`, `Instante`, `Quantidade` (valor + unidade de uso, D-325), `Sacos`, `Quilos`, `Cabecas`, `GramasPorCabecaDia`, `UaPorHectare`, `Hectares`, `Reais`. Dois objetos de valor são iguais quando os valores são iguais; nenhum tem identidade.
- **Eventos de domínio** são os eventos do livro (ADR 0007): fatos imutáveis, no passado (`distribuicao`, `lote_encerrado`), em união discriminada com `payloadVersao` (ENG-022). O caso de uso devolve o evento criado e o grava pela porta; reações (recalcular fechamento, alertas) rodam no servidor, pela fila (D-718). Não há barramento de eventos em memória.

### 7. Quando NÃO usar as camadas completas
Camadas completas custam arquivos. Elas só entram quando pagam o custo (ENG-001, ENG-217).

**Critério objetivo.** Use **camadas completas** (caso de uso + portas + adaptadores) se a funcionalidade tiver **pelo menos um** destes:
1. **regra de negócio**: validação além do formato, cálculo ou invariante;
2. **escrita offline**: o lançamento precisa funcionar sem sinal;
3. **mais de um adaptador possível**: mais de um canal (tela e API/MCP/IA) ou serviço externo trocável (D-720).

Senão, use o **caminho direto**:
- **Leitura**: tela → hook de `dados/` → consulta tipada em `plataforma/leitura/` (Supabase com RLS ou banco local), com colunas explícitas (ENG-083). Sem caso de uso e sem porta.
- **Cadastro simples online** (ex.: renomear um retiro): tela → hook de `dados/` → Edge Function do comando, que valida com contratos, chama `autorizar`, grava e audita (ENG-016, ENG-080). Sem caso de uso e sem porta.

Quando um caminho direto ganha regra, escrita offline ou um segundo canal, ele é **promovido** a camadas completas no mesmo PR que traz a novidade. **Proibido** criar interface com uma só implementação sem um desses motivos; as portas de plataforma não contam, porque sempre têm a versão de teste.

### 8. Exemplo completo: lançar distribuição no cocho (o molde)
Este é o molde que os agentes copiam. Os nomes dos arquivos aparecem antes de cada bloco; o código não tem comentários (D-900).

`packages/dominio/src/compartilhado/marca.ts` (não sai no `index.ts`: só as construtoras do domínio usam)
```ts
export type Marca<T, M extends string> = T & { readonly __marca: M };

export function marcar<T, M extends string>(valor: T): Marca<T, M> {
  return valor as Marca<T, M>;
}
```

`packages/dominio/src/nutricao/sacos.ts` · objeto de valor
```ts
import { marcar, type Marca } from '../compartilhado/marca';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado';

export type Sacos = Marca<number, 'Sacos'>;

export type ErroDeSacos = { readonly codigo: 'sacos_invalidos'; readonly informado: number };

export function criarSacos(informado: number): Resultado<Sacos, ErroDeSacos> {
  const ehQuantidadePositiva = Number.isFinite(informado) && informado > 0;
  if (!ehQuantidadePositiva) {
    return falha({ codigo: 'sacos_invalidos', informado });
  }
  return sucesso(marcar<number, 'Sacos'>(informado));
}
```

`packages/dominio/src/nutricao/distribuicao.ts` · regra e evento
```ts
import { ehDepoisDe, paraDiaDaFazenda, type DiaDaFazenda, type Fuso, type Instante } from '../compartilhado/datas';
import type { IdDeEvento } from '../compartilhado/ids';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado';
import type { Sacos } from './sacos';

export const VERSAO_REGRA_DISTRIBUICAO = 1;

export type CochoDoLote = {
  readonly cochoId: string;
  readonly fazendaId: string;
  readonly fusoDaFazenda: Fuso;
  readonly loteId: string;
  readonly versaoDoLote: number;
  readonly situacaoDoLote: 'ativo' | 'encerrado';
  readonly suplementoId: string;
};

export type EventoDeDistribuicao = {
  readonly id: IdDeEvento;
  readonly tipo: 'distribuicao';
  readonly payloadVersao: 1;
  readonly regraVersao: typeof VERSAO_REGRA_DISTRIBUICAO;
  readonly fazendaId: string;
  readonly diaFato: DiaDaFazenda;
  readonly registradoEm: Instante;
  readonly versoesConhecidas: { readonly lote: Readonly<Record<string, number>> };
  readonly payload: {
    readonly cochoId: string;
    readonly loteId: string;
    readonly suplementoId: string;
    readonly sacos: Sacos;
  };
};

export type ErroDeDistribuicao =
  | { readonly codigo: 'lote_encerrado'; readonly loteId: string }
  | { readonly codigo: 'dia_no_futuro'; readonly diaFato: DiaDaFazenda };

export function validarDistribuicao(
  cocho: CochoDoLote,
  diaFato: DiaDaFazenda,
  agora: Instante,
): Resultado<CochoDoLote, ErroDeDistribuicao> {
  if (cocho.situacaoDoLote === 'encerrado') {
    return falha({ codigo: 'lote_encerrado', loteId: cocho.loteId });
  }
  if (ehDepoisDe(diaFato, paraDiaDaFazenda(agora, cocho.fusoDaFazenda))) {
    return falha({ codigo: 'dia_no_futuro', diaFato });
  }
  return sucesso(cocho);
}

export type DadosDaDistribuicao = {
  readonly id: IdDeEvento;
  readonly agora: Instante;
  readonly cocho: CochoDoLote;
  readonly sacos: Sacos;
  readonly diaFato: DiaDaFazenda;
};

export function criarEventoDeDistribuicao(
  dados: DadosDaDistribuicao,
): Resultado<EventoDeDistribuicao, ErroDeDistribuicao> {
  const validacao = validarDistribuicao(dados.cocho, dados.diaFato, dados.agora);
  if (!validacao.ok) {
    return validacao;
  }
  const { cocho } = dados;
  return sucesso({
    id: dados.id,
    tipo: 'distribuicao',
    payloadVersao: 1,
    regraVersao: VERSAO_REGRA_DISTRIBUICAO,
    fazendaId: cocho.fazendaId,
    diaFato: dados.diaFato,
    registradoEm: dados.agora,
    versoesConhecidas: { lote: { [cocho.loteId]: cocho.versaoDoLote } },
    payload: { cochoId: cocho.cochoId, loteId: cocho.loteId, suplementoId: cocho.suplementoId, sacos: dados.sacos },
  });
}
```

`packages/aplicacao/src/compartilhado/portas.ts` e `packages/aplicacao/src/nutricao/portas.ts` · portas
```ts
import type { CochoDoLote, Evento, IdDeEvento, Instante } from '@central/dominio';

export type Relogio = { readonly agora: () => Instante };

export type GeradorDeId = { readonly novoId: () => IdDeEvento };

export type RepositorioDeEventos = { readonly registrar: (evento: Evento) => Promise<void> };

export type LeitorDeCochos = {
  readonly buscarCochoDoLote: (fazendaId: string, cochoId: string) => Promise<CochoDoLote | undefined>;
};
```

`packages/aplicacao/src/nutricao/casos-de-uso/lancarDistribuicao.ts` · caso de uso
```ts
import {
  autorizar,
  criarEventoDeDistribuicao,
  criarSacos,
  falha,
  type DiaDaFazenda,
  type ErroDeDistribuicao,
  type ErroDeSacos,
  type EventoDeDistribuicao,
  type Resultado,
  type UsuarioComVinculos,
} from '@central/dominio';
import type { GeradorDeId, Relogio, RepositorioDeEventos } from '../../compartilhado/portas';
import type { LeitorDeCochos } from '../portas';

export type ComandoDeDistribuicao = {
  readonly usuario: UsuarioComVinculos;
  readonly fazendaId: string;
  readonly cochoId: string;
  readonly sacos: number;
  readonly diaFato: DiaDaFazenda;
};

export type ErroDeLancarDistribuicao =
  | ErroDeSacos
  | ErroDeDistribuicao
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'cocho_nao_encontrado'; readonly cochoId: string };

export type DependenciasDeLancarDistribuicao = {
  readonly cochos: LeitorDeCochos;
  readonly eventos: RepositorioDeEventos;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

export function criarLancarDistribuicao(dependencias: DependenciasDeLancarDistribuicao) {
  return async function lancarDistribuicao(
    comando: ComandoDeDistribuicao,
  ): Promise<Resultado<EventoDeDistribuicao, ErroDeLancarDistribuicao>> {
    if (!autorizar(comando.usuario, 'lancar_distribuicao', comando.fazendaId)) {
      return falha({ codigo: 'sem_permissao' });
    }
    const sacos = criarSacos(comando.sacos);
    if (!sacos.ok) {
      return sacos;
    }
    const cocho = await dependencias.cochos.buscarCochoDoLote(comando.fazendaId, comando.cochoId);
    if (cocho === undefined) {
      return falha({ codigo: 'cocho_nao_encontrado', cochoId: comando.cochoId });
    }
    const evento = criarEventoDeDistribuicao({
      id: dependencias.ids.novoId(),
      agora: dependencias.relogio.agora(),
      cocho,
      sacos: sacos.valor,
      diaFato: comando.diaFato,
    });
    if (evento.ok) {
      await dependencias.eventos.registrar(evento.valor);
    }
    return evento;
  };
}
```

`packages/aplicacao/src/testes/emMemoria.ts` · adaptadores de teste
```ts
import type { CochoDoLote, Evento, IdDeEvento, Instante } from '@central/dominio';
import type { GeradorDeId, Relogio, RepositorioDeEventos } from '../compartilhado/portas';
import type { LeitorDeCochos } from '../nutricao/portas';

export type RepositorioDeEventosEmMemoria = RepositorioDeEventos & {
  readonly registrados: ReadonlyArray<Evento>;
};

export function criarRepositorioDeEventosEmMemoria(): RepositorioDeEventosEmMemoria {
  const registrados: Evento[] = [];
  return {
    registrados,
    registrar: async (evento) => {
      registrados.push(evento);
    },
  };
}

export function criarLeitorDeCochosEmMemoria(cochos: ReadonlyArray<CochoDoLote>): LeitorDeCochos {
  return {
    buscarCochoDoLote: async (fazendaId, cochoId) =>
      cochos.find((cocho) => cocho.fazendaId === fazendaId && cocho.cochoId === cochoId),
  };
}

export function criarRelogioFixo(agora: Instante): Relogio {
  return { agora: () => agora };
}

export function criarGeradorDeIdFixo(id: IdDeEvento): GeradorDeId {
  return { novoId: () => id };
}
```

`packages/aplicacao/src/nutricao/casos-de-uso/lancarDistribuicao.test.ts` · teste
```ts
import { describe, expect, it } from 'vitest';
import {
  criarCochoDoLoteDeTeste,
  diaDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  usuarioDeTeste,
} from '@central/dominio/testes';
import type { CochoDoLote } from '@central/dominio';
import {
  criarGeradorDeIdFixo,
  criarLeitorDeCochosEmMemoria,
  criarRelogioFixo,
  criarRepositorioDeEventosEmMemoria,
} from '../../testes/emMemoria';
import { criarLancarDistribuicao } from './lancarDistribuicao';

function montarCenario(cocho: CochoDoLote) {
  const eventos = criarRepositorioDeEventosEmMemoria();
  const lancarDistribuicao = criarLancarDistribuicao({
    cochos: criarLeitorDeCochosEmMemoria([cocho]),
    eventos,
    relogio: criarRelogioFixo(instanteDeTeste('2026-12-02T01:30:00Z')),
    ids: criarGeradorDeIdFixo(idDeEventoDeTeste(1)),
  });
  const comando = {
    usuario: usuarioDeTeste({ perfil: 'suplementador', fazendaId: cocho.fazendaId }),
    fazendaId: cocho.fazendaId,
    cochoId: cocho.cochoId,
    sacos: 9,
    diaFato: diaDeTeste('2026-12-01'),
  };
  return { eventos, lancarDistribuicao, comando };
}

describe('D-082 · lançar distribuição no cocho', () => {
  it('grava o evento no dia da fazenda com a versão do lote que o aparelho conhecia', async () => {
    const cocho = criarCochoDoLoteDeTeste({ fusoDaFazenda: 'America/Cuiaba', versaoDoLote: 4 });
    const { eventos, lancarDistribuicao, comando } = montarCenario(cocho);

    const resultado = await lancarDistribuicao(comando);

    expect(resultado.ok).toBe(true);
    expect(eventos.registrados).toEqual([
      expect.objectContaining({
        tipo: 'distribuicao',
        diaFato: '2026-12-01',
        versoesConhecidas: { lote: { [cocho.loteId]: 4 } },
      }),
    ]);
  });

  it('D-730 · às 21h30 em Cuiabá ainda é dia 01, então o dia 02 está no futuro', async () => {
    const cocho = criarCochoDoLoteDeTeste({ fusoDaFazenda: 'America/Cuiaba' });
    const { eventos, lancarDistribuicao, comando } = montarCenario(cocho);

    const resultado = await lancarDistribuicao({ ...comando, diaFato: diaDeTeste('2026-12-02') });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'dia_no_futuro', diaFato: '2026-12-02' } });
    expect(eventos.registrados).toEqual([]);
  });

  it('recusa distribuição em lote encerrado e não grava nada', async () => {
    const cocho = criarCochoDoLoteDeTeste({ situacaoDoLote: 'encerrado' });
    const { eventos, lancarDistribuicao, comando } = montarCenario(cocho);

    const resultado = await lancarDistribuicao(comando);

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'lote_encerrado', loteId: cocho.loteId } });
    expect(eventos.registrados).toEqual([]);
  });
});
```

`apps/central/src/plataforma/relogio.ts` e `apps/central/src/app/composicao.ts` · composição no celular
```ts
import { paraInstante } from '@central/dominio';
import type { Relogio } from '@central/aplicacao';

export const relogioDoAparelho: Relogio = { agora: () => paraInstante(Date.now()) };
```

```ts
import { criarLancarDistribuicao } from '@central/aplicacao';
import type { BancoLocal } from '../plataforma/banco-local/bancoLocal';
import { criarLeitorDeCochosLocal } from '../plataforma/banco-local/leitorDeCochosLocal';
import { criarRepositorioDeEventosOffline } from '../plataforma/banco-local/repositorioDeEventosOffline';
import { geradorUuidV7 } from '../plataforma/ids';
import { relogioDoAparelho } from '../plataforma/relogio';

export function comporCasosDeUso(bancoLocal: BancoLocal) {
  return {
    lancarDistribuicao: criarLancarDistribuicao({
      cochos: criarLeitorDeCochosLocal(bancoLocal),
      eventos: criarRepositorioDeEventosOffline(bancoLocal),
      relogio: relogioDoAparelho,
      ids: geradorUuidV7,
    }),
  };
}

export type CasosDeUso = ReturnType<typeof comporCasosDeUso>;
```

`supabase/functions/_compartilhado/composicao.ts` · composição no servidor
```ts
import { criarLancarDistribuicao } from '@central/aplicacao';
import type { ClienteDoServidor } from './adaptadores/clienteDoServidor';
import { criarLeitorDeCochosPostgres } from './adaptadores/leitorDeCochosPostgres';
import { criarRepositorioDeEventosPostgres } from './adaptadores/repositorioDeEventosPostgres';
import { geradorUuidV7 } from './adaptadores/ids';
import { relogioDoServidor } from './adaptadores/relogio';

export function comporCasosDeUsoDoServidor(cliente: ClienteDoServidor) {
  return {
    lancarDistribuicao: criarLancarDistribuicao({
      cochos: criarLeitorDeCochosPostgres(cliente),
      eventos: criarRepositorioDeEventosPostgres(cliente),
      relogio: relogioDoServidor,
      ids: geradorUuidV7,
    }),
  };
}
```

`apps/central/src/funcionalidades/campo-distribuicao/dados/useLancarDistribuicao.ts` · adaptador de entrada (hook da tela)
```ts
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export function useLancarDistribuicao() {
  return useCasosDeUso().lancarDistribuicao;
}
```

O que o molde ensina: o objeto de valor valida na criação; a regra mora no domínio e recebe `agora` e `id` como valores; o caso de uso só orquestra e depende de portas; o teste monta tudo em memória e cita a decisão no `describe`; a composição é o único lugar que conhece os adaptadores; a tela nunca vê o banco.

### 9. Como verificar (automação)
| O quê | Ferramenta | Situação |
|---|---|---|
| Fronteiras entre camadas e pacotes, ciclos, importação do legado | **`dependency-cruiser`** com as regras abaixo, num passo `arquitetura` do CI, bloqueante | alvo |
| Retorno rápido no editor | ESLint `no-restricted-imports` e `no-restricted-globals` por pasta (ENG-011, ENG-014, ENG-015, ENG-216) | alvo |
| Sem comentários | `scripts/verificar-comentarios.mjs` (ENG-199) | alvo |
| Metadados de rastreio (prancheta, nó do Paper, decisão no `describe`) | `scripts/verificar-rastreio.mjs` (ENG-005, ENG-161, ENG-166) | alvo |
| Funções pequenas, nomes, números mágicos, código morto | ESLint (ENG-226 a ENG-232) e `knip` | alvo |

**Escolha da ferramenta de fronteiras: `dependency-cruiser`.** As duas opções consideradas foram `dependency-cruiser` e `eslint-plugin-boundaries`. A escolha é o `dependency-cruiser` porque: (1) as regras são caminhos e expressões regulares, num arquivo só, independente da configuração do ESLint do legado; (2) detecta ciclos (`circular`) e importação do legado `src/`; (3) cobre `packages/`, `apps/central/` e `supabase/functions/` num único passo, que é o **teste de arquitetura** do CI; (4) gera o desenho das dependências, que pode ser anexado ao PR para o dono ver. O `eslint-plugin-boundaries` fica como alternativa se o time quiser o aviso dentro do editor; o retorno no editor já vem do `no-restricted-imports`. A documentação e a versão **não foram conferidas com o Context7 nesta rodada**; isso é feito no PR que instalar a ferramenta, com os critérios de ENG-205, e a sintaxe abaixo é ajustada se preciso.

Regras de fronteira (alvo):
```js
module.exports = {
  forbidden: [
    {"name": "dominio-sem-dependencias", "severity": "error", "from": {"path": "^packages/dominio/"}, "to": {"pathNot": ["^packages/dominio/", "(^|/)node_modules/vitest/"]}},
    {"name": "aplicacao-so-conhece-dominio", "severity": "error", "from": {"path": "^packages/aplicacao/"}, "to": {"pathNot": ["^packages/(aplicacao|dominio)/", "(^|/)node_modules/vitest/"]}},
    {"name": "contratos-nao-conhece-aplicacao", "severity": "error", "from": {"path": "^packages/contratos/"}, "to": {"path": "^packages/(aplicacao|ui)/"}},
    {"name": "ui-sem-regra", "severity": "error", "from": {"path": "^packages/ui/"}, "to": {"path": "^packages/(dominio|aplicacao|contratos)/"}},
    {"name": "pacote-nao-conhece-app", "severity": "error", "from": {"path": "^packages/"}, "to": {"path": "^(apps|supabase)/"}},
    {"name": "tela-nao-ve-plataforma", "severity": "error", "from": {"path": "^apps/central/src/funcionalidades/[^/]+/(telas|componentes|formularios)/"}, "to": {"path": "^apps/central/src/plataforma/"}},
    {"name": "dados-so-le-pela-leitura", "severity": "error", "from": {"path": "^apps/central/src/funcionalidades/[^/]+/dados/"}, "to": {"path": "^apps/central/src/plataforma/", "pathNot": "^apps/central/src/plataforma/leitura/"}},
    {"name": "so-composicao-liga-adaptadores", "severity": "error", "from": {"path": "^apps/central/src/app/", "pathNot": "^apps/central/src/app/composicao(DeExemplo)?\\.ts$"}, "to": {"path": "^apps/central/src/plataforma/"}},
    {"name": "composicao-de-producao-sem-exemplo", "severity": "error", "from": {"path": "^apps/central/src/main\\.tsx$"}, "to": {"reachable": true, "path": ["^apps/central/src/app/composicaoDeExemplo\\.ts$", "^packages/aplicacao/src/testes/", "^apps/central/src/plataforma/memoria/exemplos/", "^apps/central/src/plataforma/exemplo/", "^apps/central/src/plataforma/memoria/resumoDaFazendaExemplo\\.ts$", "^apps/central/src/plataforma/memoria/padroesDaFazendaExemplo\\.ts$"]}},
    {"name": "function-usa-composicao", "severity": "error", "from": {"path": "^supabase/functions/", "pathNot": ["^supabase/functions/_compartilhado/composicao\\.ts$", "^supabase/functions/_compartilhado/adaptadores/"]}, "to": {"path": "^supabase/functions/_compartilhado/adaptadores/"}},
    {"name": "central-sem-legado", "severity": "error", "from": {"path": "^(apps|packages|supabase/functions)/"}, "to": {"path": "^src/"}},
    {"name": "producao-sem-apoio-de-teste", "severity": "error", "from": {"path": "^(apps|packages|supabase/functions)/", "pathNot": ["\\.test\\.(ts|tsx)$", "^apps/central/tests/", "^apps/central/fumaca/", "(^|/)testes/", "DeTeste\\.(ts|tsx)$"]}, "to": {"path": "DeTeste\\.(ts|tsx)$"}},
    {"name": "sem-ciclos", "severity": "error", "from": {}, "to": {"circular": true}},
  ],
};
```

## Consequências
- **Mais fácil:** o mesmo caso de uso roda no celular offline, nas Edge Functions e nos testes; testar fluxo sem banco, sem rede e sem hora real; trocar um adaptador (motor offline, serviço externo D-720, Sentry) sem tocar na regra; revisar, porque todo fluxo com regra tem o mesmo formato; acrescentar API, MCP e IA chamando casos de uso que já existem.
- **Mais difícil:** mais arquivos por funcionalidade com regra (domínio, caso de uso, portas, adaptadores, composição); o agente precisa decidir entre camadas completas e caminho direto pelo critério da seção 7; um pacote a mais (`@central/aplicacao`) no monorepo e no mapa de importações do Deno.
- **Vigiar:** portas que crescem demais (sinal de agregado mal cortado); casos de uso que começam a calcular (a regra deve descer para o domínio); caminho direto que ganhou regra e não foi promovido; adaptadores com `if` de negócio; o tamanho do `@central/aplicacao` no pacote do celular (D-743).

## Explicação para o dono
Pense na Central como uma fazenda bem organizada. O **domínio** é o caderno de regras da Máxima: como calcular a instrução de cocho, quando um lote está encerrado, que dia vale para um lançamento. Ele não sabe se está no celular ou no servidor. A **aplicação** é o "passo a passo" de cada tarefa, com o nome que o pessoal usa ("lançar distribuição", "transferir lote"): ela pede as informações que precisa, chama o caderno de regras e manda guardar o resultado. Os **adaptadores** são as tomadas: uma tomada para o celular sem internet, outra para o servidor, outra para os testes automáticos. A **composição** é o quadro de luz que liga cada tarefa à tomada certa. Por isso a mesma tarefa funciona igual no celular no meio do pasto, no servidor e no teste, e trocar uma peça de fora não mexe nas regras. Para coisas simples, como mostrar uma lista ou renomear um retiro, não se usa todo esse caminho, para não criar burocracia. E o código não leva comentários: o motivo de cada regra fica no nome dos testes, nos commits, nos PRs, nas ADRs e no registro de decisões, onde o senhor e os agentes conseguem encontrar.
