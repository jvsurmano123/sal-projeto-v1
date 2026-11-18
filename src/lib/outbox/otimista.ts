/**
 * Efeitos otimistas: o que o aparelho já mostra antes de a operação subir.
 *
 * Dois caminhos, que não se somam:
 * 1. Banco local (`BancoLocalOtimista`, quando configurado): o efeito é
 *    GRAVADO na linha e o id do item entra em `_pendentes`. Aplicar é
 *    idempotente (se o id já está em `_pendentes`, não aplica de novo).
 * 2. Visão otimista (`calcularVisaoOtimista`): calculada na hora a partir dos
 *    itens não enviados, ignorando os que já estão em `_pendentes` da linha.
 *
 * Marcas gravadas nas linhas do banco local:
 * - `_pendentes: string[]` — ids dos itens da outbox que ainda não subiram;
 * - `_desfazer: { [itemId]: campos anteriores }` — para desfazer `lote_alterado`;
 * - `_removido: true` — lote excluído offline (a linha só some quando a
 *   exclusão sobe; até lá as telas devem escondê-la);
 * - `_otimista: true` — linha criada só no aparelho (lote criado offline);
 * - `_aplicado: { [itemId]: kg }` — quanto cada baixa de estoque realmente
 *   mexeu no saldo (o saldo local nunca fica < 0); o desfazer reverte isso;
 * - `_estoqueNegativo: true` — a baixa foi limitada em 0: o saldo real precisa
 *   ser conferido quando houver rede.
 *
 * Por que `_pendentes` evita contar duas vezes: o pacote de campo troca as
 * linhas pelas do servidor (sem marcas) e chama o reaplicador, que aplica de
 * novo só o que não está marcado. Se o pacote NÃO trouxer um conjunto (ex.:
 * `supplement_ingredients` com o servidor de volta na 0040), as linhas antigas
 * ficam com as marcas e o reaplicador não desconta outra vez.
 *
 * `pasto_abastecido` NÃO grava linha em `distribuicoes`: relatórios e gráficos
 * leem essa tabela e uma linha incompleta apareceria neles. Os pastos
 * abastecidos pendentes saem da visão calculada (`calcularPastosAbastecidos`).
 */
import type { BancoLocalOtimista, EfeitoOtimista, TabelaLocal } from './tipos';

export type EfeitoDoItem = EfeitoOtimista & { itemId: string };

interface LinhaLocal {
  id: string;
  _pendentes?: string[];
  _desfazer?: Record<string, Record<string, unknown>>;
  _removido?: boolean;
  _otimista?: boolean;
  _aplicado?: Record<string, number>;
  _estoqueNegativo?: boolean;
  [campo: string]: unknown;
}

function comPendente(linha: LinhaLocal, itemId: string): string[] {
  const atuais = linha._pendentes ?? [];
  return atuais.includes(itemId) ? atuais : [...atuais, itemId];
}

function semPendente(linha: LinhaLocal, itemId: string): string[] {
  return (linha._pendentes ?? []).filter((id) => id !== itemId);
}

/** Atualiza `_aplicado` e tira `_estoqueNegativo` quando não resta item pendente. */
function limparMarcasDeEstoque(linha: LinhaLocal, aplicadoRestante: Record<string, number>) {
  if (Object.keys(aplicadoRestante).length) linha._aplicado = aplicadoRestante;
  else delete linha._aplicado;
  if (!linha._pendentes?.length) delete linha._estoqueNegativo;
}

function numero(valor: unknown): number {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : 0;
}

/** Evita 99.99999999 depois de várias somas em ponto flutuante (gramas bastam). */
function arredondarKg(kg: number): number {
  return Math.round(kg * 1000) / 1000;
}

/** Id da linha sintética de `distribuicoes` criada para um abastecimento pendente. */
export function idDistribuicaoOtimista(itemId: string, pastoId: string): string {
  return `otimista:${itemId}:${pastoId}`;
}

async function obterLinha(
  banco: BancoLocalOtimista,
  tabela: TabelaLocal,
  id: string,
): Promise<LinhaLocal | undefined> {
  return banco.obter<LinhaLocal>(tabela, id);
}

/** Aplica UM efeito no banco local. Idempotente por `itemId`. */
async function aplicarUm(banco: BancoLocalOtimista, efeito: EfeitoOtimista, itemId: string) {
  switch (efeito.tipo) {
    case 'animais_lote': {
      const lote = await obterLinha(banco, 'lots', efeito.loteId);
      if (!lote || lote._pendentes?.includes(itemId)) return;
      const atual = typeof lote.animal_count === 'number' ? lote.animal_count : 0;
      await banco.gravar('lots', {
        ...lote,
        animal_count: atual + efeito.delta,
        _pendentes: comPendente(lote, itemId),
      });
      return;
    }
    case 'pasto_abastecido':
      // Só na visão calculada (ver o cabeçalho).
      return;
    case 'estoque_insumo': {
      const insumo = await obterLinha(banco, 'supplement_ingredients', efeito.insumoId);
      if (!insumo || insumo._pendentes?.includes(itemId)) return;
      // Nunca deixa o saldo local abaixo de zero: aplica o delta até o zero e
      // guarda o que de fato foi aplicado (`_aplicado`) para o desfazer reverter
      // exatamente isso.
      const atual = numero(insumo.current_stock);
      const piso = Math.min(atual, 0);
      const novo = arredondarKg(Math.max(atual + efeito.deltaKg, piso));
      const aplicado = arredondarKg(novo - atual);
      const limitou = aplicado !== arredondarKg(efeito.deltaKg);
      const gravar: LinhaLocal = {
        ...insumo,
        current_stock: novo,
        _aplicado: { ...(insumo._aplicado ?? {}), [itemId]: aplicado },
        _pendentes: comPendente(insumo, itemId),
      };
      if (limitou) gravar._estoqueNegativo = true;
      await banco.gravar('supplement_ingredients', gravar);
      return;
    }
    case 'lote_novo': {
      const existente = await obterLinha(banco, 'lots', efeito.lote.id);
      if (existente) {
        if (existente._pendentes?.includes(itemId)) return;
        // A linha já veio do servidor (ou de outro efeito): só marca.
        await banco.gravar('lots', { ...existente, _pendentes: comPendente(existente, itemId) });
        return;
      }
      await banco.gravar('lots', { ...efeito.lote, _otimista: true, _pendentes: [itemId] });
      return;
    }
    case 'lote_alterado': {
      const lote = await obterLinha(banco, 'lots', efeito.loteId);
      if (!lote || lote._pendentes?.includes(itemId)) return;
      const anteriores: Record<string, unknown> = {};
      for (const campo of Object.keys(efeito.campos)) anteriores[campo] = lote[campo];
      await banco.gravar('lots', {
        ...lote,
        ...efeito.campos,
        _desfazer: { ...(lote._desfazer ?? {}), [itemId]: anteriores },
        _pendentes: comPendente(lote, itemId),
      });
      return;
    }
    case 'lote_removido': {
      const lote = await obterLinha(banco, 'lots', efeito.loteId);
      if (!lote || lote._pendentes?.includes(itemId)) return;
      await banco.gravar('lots', { ...lote, _removido: true, _pendentes: comPendente(lote, itemId) });
      return;
    }
  }
}

/** Desfaz UM efeito (descartar). Só mexe se o `itemId` estiver em `_pendentes`. */
async function desfazerUm(banco: BancoLocalOtimista, efeito: EfeitoOtimista, itemId: string) {
  switch (efeito.tipo) {
    case 'animais_lote': {
      const lote = await obterLinha(banco, 'lots', efeito.loteId);
      if (!lote || !lote._pendentes?.includes(itemId)) return;
      const atual = typeof lote.animal_count === 'number' ? lote.animal_count : 0;
      await banco.gravar('lots', {
        ...lote,
        animal_count: atual - efeito.delta,
        _pendentes: semPendente(lote, itemId),
      });
      return;
    }
    case 'pasto_abastecido': {
      // Limpa a linha que versões anteriores gravavam.
      await banco.remover('distribuicoes', idDistribuicaoOtimista(itemId, efeito.pastoId));
      return;
    }
    case 'estoque_insumo': {
      const insumo = await obterLinha(banco, 'supplement_ingredients', efeito.insumoId);
      if (!insumo || !insumo._pendentes?.includes(itemId)) return;
      const { [itemId]: aplicado, ...outros } = insumo._aplicado ?? {};
      // Linhas antigas (sem `_aplicado`): reverte o delta inteiro.
      const reverter = typeof aplicado === 'number' ? aplicado : efeito.deltaKg;
      const novo: LinhaLocal = {
        ...insumo,
        current_stock: arredondarKg(numero(insumo.current_stock) - reverter),
        _pendentes: semPendente(insumo, itemId),
      };
      limparMarcasDeEstoque(novo, outros);
      await banco.gravar('supplement_ingredients', novo);
      return;
    }
    case 'lote_novo': {
      const lote = await obterLinha(banco, 'lots', efeito.lote.id);
      if (!lote || !lote._pendentes?.includes(itemId)) return;
      if (lote._otimista) await banco.remover('lots', lote.id);
      else await banco.gravar('lots', { ...lote, _pendentes: semPendente(lote, itemId) });
      return;
    }
    case 'lote_alterado': {
      const lote = await obterLinha(banco, 'lots', efeito.loteId);
      if (!lote || !lote._pendentes?.includes(itemId)) return;
      const { [itemId]: anteriores, ...outros } = lote._desfazer ?? {};
      const novo: LinhaLocal = { ...lote, ...(anteriores ?? {}), _pendentes: semPendente(lote, itemId) };
      if (Object.keys(outros).length) novo._desfazer = outros;
      else delete novo._desfazer;
      await banco.gravar('lots', novo);
      return;
    }
    case 'lote_removido': {
      const lote = await obterLinha(banco, 'lots', efeito.loteId);
      if (!lote || !lote._pendentes?.includes(itemId)) return;
      const novo: LinhaLocal = { ...lote, _pendentes: semPendente(lote, itemId) };
      delete novo._removido;
      await banco.gravar('lots', novo);
      return;
    }
  }
}

/** O item subiu: o efeito vira "real" e a marca de pendente sai. */
async function confirmarUm(banco: BancoLocalOtimista, efeito: EfeitoOtimista, itemId: string) {
  switch (efeito.tipo) {
    case 'pasto_abastecido':
      // A linha verdadeira vem do servidor na próxima leitura.
      await banco.remover('distribuicoes', idDistribuicaoOtimista(itemId, efeito.pastoId));
      return;
    case 'lote_removido':
      await banco.remover('lots', efeito.loteId);
      return;
    case 'estoque_insumo': {
      // O servidor também baixou: o saldo fica, só a marca sai.
      const insumo = await obterLinha(banco, 'supplement_ingredients', efeito.insumoId);
      if (!insumo || !insumo._pendentes?.includes(itemId)) return;
      const { [itemId]: _aplicado, ...outros } = insumo._aplicado ?? {};
      void _aplicado;
      const novo: LinhaLocal = { ...insumo, _pendentes: semPendente(insumo, itemId) };
      limparMarcasDeEstoque(novo, outros);
      await banco.gravar('supplement_ingredients', novo);
      return;
    }
    default: {
      const loteId = efeito.tipo === 'lote_novo' ? efeito.lote.id : efeito.loteId;
      const lote = await obterLinha(banco, 'lots', loteId);
      if (!lote || !lote._pendentes?.includes(itemId)) return;
      const novo: LinhaLocal = { ...lote, _pendentes: semPendente(lote, itemId) };
      if (efeito.tipo === 'lote_novo') {
        delete novo._otimista;
        delete novo._provisorio; // #42: confirmado, deixa de ser lote só do aparelho
      }
      if (lote._desfazer?.[itemId]) {
        const { [itemId]: _confirmado, ...outros } = lote._desfazer;
        void _confirmado;
        if (Object.keys(outros).length) novo._desfazer = outros;
        else delete novo._desfazer;
      }
      await banco.gravar('lots', novo);
    }
  }
}

/**
 * Faxina (#57): tira de `_pendentes` (e de `_aplicado`/`_desfazer`) os ids de
 * itens que NÃO existem mais na fila. Marca órfã nunca mais seria desfeita nem
 * reaplicada. O VALOR da linha não é mexido: um item que sumiu pode ter sido
 * enviado (o servidor fez o mesmo) ou descartado, e a linha não diz qual;
 * a queda entre "remover" e "desfazer" já não acontece (descartar/corrigir
 * rodam numa transação só). No-op sem `listar` ou sem banco.
 */
export async function limparPendentesOrfaos(
  banco: BancoLocalOtimista | null | undefined,
  idsVivos: ReadonlySet<string>,
): Promise<void> {
  if (!banco?.listar) return;
  for (const tabela of ['lots', 'supplement_ingredients'] as const) {
    for (const linha of await banco.listar<LinhaLocal>(tabela)) {
      const pendentes = linha._pendentes ?? [];
      const orfaos = pendentes.filter((id) => !idsVivos.has(id));
      if (!orfaos.length) continue;
      const novo: LinhaLocal = { ...linha, _pendentes: pendentes.filter((id) => idsVivos.has(id)) };
      for (const marca of ['_aplicado', '_desfazer'] as const) {
        const atual = linha[marca] as Record<string, unknown> | undefined;
        if (!atual) continue;
        const resto = Object.fromEntries(Object.entries(atual).filter(([id]) => idsVivos.has(id)));
        if (Object.keys(resto).length) (novo as Record<string, unknown>)[marca] = resto;
        else delete (novo as Record<string, unknown>)[marca];
      }
      if (!novo._pendentes?.length) delete novo._estoqueNegativo;
      await banco.gravar(tabela, novo);
    }
  }
}

/** Aplica os efeitos de um item no banco local (no-op sem banco). */
export async function aplicarEfeitos(
  banco: BancoLocalOtimista | null | undefined,
  itemId: string,
  efeitos: EfeitoOtimista[],
): Promise<void> {
  if (!banco) return;
  for (const efeito of efeitos) await aplicarUm(banco, efeito, itemId);
}

/** Desfaz os efeitos de um item (em ordem inversa). No-op sem banco. */
export async function desfazerEfeitos(
  banco: BancoLocalOtimista | null | undefined,
  itemId: string,
  efeitos: EfeitoOtimista[],
): Promise<void> {
  if (!banco) return;
  for (const efeito of [...efeitos].reverse()) await desfazerUm(banco, efeito, itemId);
}

/** Tira o item de `_pendentes` depois do envio com sucesso. No-op sem banco. */
export async function confirmarEfeitos(
  banco: BancoLocalOtimista | null | undefined,
  itemId: string,
  efeitos: EfeitoOtimista[],
): Promise<void> {
  if (!banco) return;
  for (const efeito of efeitos) await confirmarUm(banco, efeito, itemId);
}

/**
 * Reaplica no banco local os efeitos ainda pendentes (ex.: depois que o banco
 * local regravou as linhas com os dados do servidor e perdeu os `_pendentes`).
 * Idempotente: o que já está marcado não é aplicado de novo.
 */
export async function reaplicarEfeitos(
  banco: BancoLocalOtimista,
  efeitos: EfeitoDoItem[],
): Promise<void> {
  for (const { itemId, ...efeito } of efeitos) {
    await aplicarUm(banco, efeito as EfeitoOtimista, itemId);
  }
}

// ─── Visão otimista (calculada, sem gravar) ────────────────────────────────

type LoteVisao = { id: string; animal_count?: number | null; _pendentes?: string[] };

/**
 * Aplica os efeitos (em ordem de `seq`) sobre uma lista de lotes, sem mutar a
 * entrada. Efeitos cujo `itemId` já está em `_pendentes` da linha são
 * ignorados (já estão gravados nela).
 */
export function calcularVisaoOtimista<L extends LoteVisao>(lotes: L[], efeitos: EfeitoDoItem[]): L[] {
  let lista: L[] = lotes.map((l) => ({ ...l }));
  const jaGravado = (lote: L | undefined, itemId: string) => !!lote?._pendentes?.includes(itemId);
  const marcar = (lote: L, itemId: string): L => ({
    ...lote,
    _pendentes: [...(lote._pendentes ?? []), itemId],
  });

  for (const efeito of efeitos) {
    switch (efeito.tipo) {
      case 'animais_lote': {
        lista = lista.map((l) => {
          if (l.id !== efeito.loteId || jaGravado(l, efeito.itemId)) return l;
          const atual = typeof l.animal_count === 'number' ? l.animal_count : 0;
          return { ...marcar(l, efeito.itemId), animal_count: atual + efeito.delta };
        });
        break;
      }
      case 'lote_novo': {
        if (lista.some((l) => l.id === efeito.lote.id)) break;
        lista.push({ ...(efeito.lote as unknown as L), _pendentes: [efeito.itemId] });
        break;
      }
      case 'lote_alterado': {
        lista = lista.map((l) =>
          l.id !== efeito.loteId || jaGravado(l, efeito.itemId)
            ? l
            : { ...marcar(l, efeito.itemId), ...(efeito.campos as Partial<L>) },
        );
        break;
      }
      case 'lote_removido': {
        lista = lista.filter((l) => l.id !== efeito.loteId);
        break;
      }
      case 'pasto_abastecido':
      case 'estoque_insumo':
        break;
    }
  }
  // Lotes excluídos offline e já marcados no banco local também somem da visão.
  return lista.filter((l) => !(l as { _removido?: boolean })._removido);
}

/** Pastos com abastecimento pendente na data (yyyy-mm-dd). */
export function calcularPastosAbastecidos(efeitos: EfeitoDoItem[], data: string): Set<string> {
  const pastos = new Set<string>();
  for (const efeito of efeitos) {
    if (efeito.tipo === 'pasto_abastecido' && efeito.data === data) pastos.add(efeito.pastoId);
  }
  return pastos;
}

// ─── Banco local falso (testes) ────────────────────────────────────────────

export interface BancoLocalFalso extends BancoLocalOtimista {
  tabelas: Map<TabelaLocal, Map<string, Record<string, unknown> & { id: string }>>;
  linha(tabela: TabelaLocal, id: string): (Record<string, unknown> & { id: string }) | undefined;
}

export function criarBancoLocalFalso(
  inicial: Partial<Record<TabelaLocal, Array<Record<string, unknown> & { id: string }>>> = {},
): BancoLocalFalso {
  const tabelas: BancoLocalFalso['tabelas'] = new Map();
  const tabela = (nome: TabelaLocal) => {
    let t = tabelas.get(nome);
    if (!t) {
      t = new Map();
      tabelas.set(nome, t);
    }
    return t;
  };
  for (const [nome, linhas] of Object.entries(inicial) as Array<[TabelaLocal, Array<Record<string, unknown> & { id: string }>]>) {
    for (const l of linhas) tabela(nome).set(l.id, structuredClone(l));
  }
  return {
    tabelas,
    linha: (nome, id) => tabela(nome).get(id),
    async obter<T extends { id: string }>(nome: TabelaLocal, id: string) {
      const l = tabela(nome).get(id);
      return l ? (structuredClone(l) as unknown as T) : undefined;
    },
    async gravar<T extends { id: string }>(nome: TabelaLocal, registro: T) {
      tabela(nome).set(registro.id, structuredClone(registro) as unknown as Record<string, unknown> & { id: string });
    },
    async remover(nome: TabelaLocal, id: string) {
      tabela(nome).delete(id);
    },
    async listar<T extends { id: string }>(nome: TabelaLocal) {
      return [...tabela(nome).values()].map((l) => structuredClone(l) as unknown as T);
    },
  };
}
