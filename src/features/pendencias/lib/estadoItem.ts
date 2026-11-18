/**
 * Regras de apresentação de um item da outbox na tela de Pendências.
 * Funções puras (fáceis de testar).
 */
import type { ItemOutboxVisivel } from '@/lib/outbox';

export type TomEstado = 'neutro' | 'aviso' | 'problema';

export interface EstadoApresentado {
  /** "Aguardando envio", "Com problema"… */
  rotulo: string;
  /** Frase complementar (mensagem do erro, quando tenta de novo…). */
  detalhe?: string;
  tom: TomEstado;
}

/** "menos de 1 min", "5 min", "2 h", "1 dia". */
export function formatarEspera(ms: number): string {
  const minutos = Math.ceil(ms / 60_000);
  if (minutos <= 1) return 'menos de 1 min';
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? '1 dia' : `${dias} dias`;
}

export function formatarDataHora(epochMs: number): string {
  return new Date(epochMs).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function estadoDoItem(
  item: ItemOutboxVisivel,
  agora: number,
  porId: ReadonlyMap<string, ItemOutboxVisivel>,
): EstadoApresentado {
  if (item.estado === 'falhou') {
    return {
      rotulo: 'Com problema',
      detalhe: item.erro?.mensagem ?? 'O servidor recusou este lançamento.',
      tom: 'problema',
    };
  }

  if (item.bloqueadoPor) {
    const bloqueador = porId.get(item.bloqueadoPor);
    return {
      rotulo: 'Bloqueado por outro lançamento',
      detalhe: bloqueador
        ? `Depende de "${bloqueador.rotulo}${bloqueador.descricao ? ` · ${bloqueador.descricao}` : ''}", que está com problema. Resolva aquele primeiro.`
        : 'Depende de um lançamento que está com problema. Resolva aquele primeiro.',
      tom: 'aviso',
    };
  }

  if (item.estado === 'enviando') {
    return { rotulo: 'Enviando…', tom: 'neutro' };
  }

  if (item.proximaTentativa > agora) {
    return {
      rotulo: `Tentando de novo em ${formatarEspera(item.proximaTentativa - agora)}`,
      detalhe: item.erro?.mensagem,
      tom: 'aviso',
    };
  }

  return { rotulo: 'Aguardando envio', tom: 'neutro' };
}

/**
 * Ids dos itens que dependem (direta ou indiretamente) de `id`, segundo a
 * lista atual. É o que `descartar` também vai remover.
 */
export function dependentesDe(id: string, itens: readonly ItemOutboxVisivel[]): string[] {
  const encontrados = new Set<string>();
  let fronteira = [id];
  while (fronteira.length > 0) {
    const proxima: string[] = [];
    for (const item of itens) {
      if (item.id === id || encontrados.has(item.id)) continue;
      if (item.dependeDe?.some((d) => fronteira.includes(d))) {
        encontrados.add(item.id);
        proxima.push(item.id);
      }
    }
    fronteira = proxima;
  }
  return [...encontrados];
}

/** Campos do payload que o formulário "Corrigir" consegue editar. */
export type ValorEditavel = string | number | boolean | null;

/**
 * Identificadores (id, farm_id, usuario_id, created_by, supplement_id,
 * lote_origem_id, pasture_origem_id…) nunca são editáveis: trocar um deles
 * só gera outra falha permanente (PERMISSAO_NEGADA, 23502, FK).
 */
export function ehIdentificador(chave: string): boolean {
  return chave === 'id' || chave === 'created_by' || chave === 'delivered_by' || /(^|_)id$/.test(chave);
}

function primitivos(payload: unknown): Array<[string, ValorEditavel]> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  return Object.entries(payload as Record<string, unknown>).filter(
    (par): par is [string, ValorEditavel] => {
      const v = par[1];
      return v === null || ['string', 'number', 'boolean'].includes(typeof v);
    },
  );
}

/**
 * Campos internos do ajuste de quantidade: guardam o que o formulário leu
 * (base da conferência de conflito) e de onde o ajuste veio. Editá-los à mão
 * burlaria a conferência; ficam só como leitura.
 */
const CAMPOS_SOMENTE_LEITURA = new Set(['quantidade_base', 'apos_edicao']);

function ehSomenteLeitura(chave: string): boolean {
  return ehIdentificador(chave) || CAMPOS_SOMENTE_LEITURA.has(chave);
}

/** Campos simples do payload que o usuário pode editar (sem identificadores nem campos internos). */
export function camposEditaveis(payload: unknown): Array<[string, ValorEditavel]> {
  return primitivos(payload).filter(([chave]) => !ehSomenteLeitura(chave));
}

/** Identificadores e campos internos do payload, exibidos só como texto. */
export function camposIdentificadores(payload: unknown): Array<[string, ValorEditavel]> {
  return primitivos(payload).filter(([chave]) => ehSomenteLeitura(chave));
}

export type TipoFormulario = 'batida' | 'transferencia' | 'generico';

export function tipoFormulario(item: Pick<ItemOutboxVisivel, 'tipo'>): TipoFormulario {
  if (item.tipo === 'batida') return 'batida';
  if (item.tipo === 'transferencia') return 'transferencia';
  return 'generico';
}

/** Número digitado (aceita vírgula). `NaN` se vazio ou inválido. */
export function lerNumero(texto: string | boolean | undefined): number {
  const t = String(texto ?? '').trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
}

export type ResultadoCorrecao =
  | { ok: true; payload: Record<string, unknown> }
  | { ok: false; erro: string; campo?: string };

type Rascunho = Record<string, string | boolean>;

interface IngredienteLinha {
  ingredient_id?: string;
  quantity_used?: number;
  unit_cost_at_time?: number;
}

interface DestinoLinha {
  pasture_destino_id?: string;
  pasture_destino_nome?: string;
  quantidade?: number;
}

export function ingredientesDe(payload: unknown): IngredienteLinha[] {
  const v = (payload as { ingredients?: unknown } | null)?.ingredients;
  return Array.isArray(v) ? (v as IngredienteLinha[]) : [];
}

export function destinosDe(payload: unknown): DestinoLinha[] {
  const v = (payload as { destinos?: unknown } | null)?.destinos;
  return Array.isArray(v) ? (v as DestinoLinha[]) : [];
}

/** Rascunho inicial (texto) dos campos editáveis do tipo. */
export function rascunhoInicial(item: Pick<ItemOutboxVisivel, 'tipo' | 'payload'>): Rascunho {
  const r: Rascunho = {};
  const p = (item.payload ?? {}) as Record<string, unknown>;
  const tipo = tipoFormulario(item);
  if (tipo === 'batida') {
    ingredientesDe(p).forEach((ing, i) => { r[`ing.${i}`] = String(ing.quantity_used ?? ''); });
    r.bags_produced = String(p.bags_produced ?? '');
    r.bag_weight_kg = String(p.bag_weight_kg ?? '');
    return r;
  }
  if (tipo === 'transferencia') {
    const destinos = destinosDe(p);
    if (destinos.length === 0) r.quantidade_total = String(p.quantidade_total ?? '');
    destinos.forEach((d, i) => { r[`dest.${i}`] = String(d.quantidade ?? ''); });
    return r;
  }
  for (const [chave, valor] of camposEditaveis(p)) {
    r[chave] = typeof valor === 'boolean' ? valor : valor === null ? '' : String(valor);
  }
  return r;
}

/** Soma das quantidades por destino digitadas (ignora o que não é número). */
export function somaDestinos(payload: unknown, rascunho: Rascunho): number {
  return destinosDe(payload).reduce((s, _d, i) => {
    const n = lerNumero(rascunho[`dest.${i}`]);
    return s + (Number.isFinite(n) ? n : 0);
  }, 0);
}

function arredondar(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Monta o payload corrigido a partir do rascunho, só mexendo nos campos
 * editáveis do tipo. Valida por campo, apontando qual está errado.
 */
export function montarPayloadCorrigido(
  item: Pick<ItemOutboxVisivel, 'tipo' | 'payload'>,
  rascunho: Rascunho,
): ResultadoCorrecao {
  const original = (item.payload ?? {}) as Record<string, unknown>;
  const novo: Record<string, unknown> = { ...original };
  const tipo = tipoFormulario(item);

  if (tipo === 'batida') {
    const ings = ingredientesDe(original);
    const novos: IngredienteLinha[] = [];
    for (let i = 0; i < ings.length; i++) {
      const n = lerNumero(rascunho[`ing.${i}`]);
      if (!Number.isFinite(n) || n <= 0) {
        return { ok: false, campo: `ing.${i}`, erro: `Ingrediente ${i + 1}: informe uma quantidade (kg) maior que zero.` };
      }
      novos.push({ ...ings[i], quantity_used: n });
    }
    const sacos = lerNumero(rascunho.bags_produced);
    if (!Number.isFinite(sacos) || sacos < 0) {
      return { ok: false, campo: 'bags_produced', erro: 'Sacos produzidos: informe um número maior ou igual a zero.' };
    }
    const peso = lerNumero(rascunho.bag_weight_kg);
    if (!Number.isFinite(peso) || peso <= 0) {
      return { ok: false, campo: 'bag_weight_kg', erro: 'Peso do saco: informe um número maior que zero.' };
    }
    const custo = (lista: IngredienteLinha[]) =>
      lista.reduce((s, i) => s + (Number(i.quantity_used) || 0) * (Number(i.unit_cost_at_time) || 0), 0);
    // O custo total acompanha sempre as quantidades editadas (quantidade x custo unitário).
    // Sem custo unitário conhecido (nulo/ausente) não dá para recalcular: mantém o valor original.
    if (novos.every((i) => i.unit_cost_at_time != null && Number.isFinite(Number(i.unit_cost_at_time)))) {
      novo.total_cost = arredondar(custo(novos));
    }
    novo.ingredients = novos;
    novo.bags_produced = sacos;
    novo.bag_weight_kg = peso;
    return { ok: true, payload: novo };
  }

  if (tipo === 'transferencia') {
    const destinos = destinosDe(original);
    if (destinos.length === 0) {
      const n = lerNumero(rascunho.quantidade_total);
      if (!Number.isInteger(n) || n <= 0) {
        return { ok: false, campo: 'quantidade_total', erro: 'Quantidade total: informe um número inteiro maior que zero.' };
      }
      novo.quantidade_total = n;
      novo.tipo = original.tipo; // preserva 'total'/'parcial': só as quantidades mudam
      return { ok: true, payload: novo };
    }
    const novos: DestinoLinha[] = [];
    for (let i = 0; i < destinos.length; i++) {
      const n = lerNumero(rascunho[`dest.${i}`]);
      if (!Number.isInteger(n) || n <= 0) {
        const nome = destinos[i].pasture_destino_nome || `destino ${i + 1}`;
        return { ok: false, campo: `dest.${i}`, erro: `Quantidade em ${nome}: informe um número inteiro maior que zero.` };
      }
      novos.push({ ...destinos[i], quantidade: n });
    }
    novo.destinos = novos;
    novo.quantidade_total = novos.reduce((s, d) => s + (d.quantidade ?? 0), 0);
    novo.tipo = original.tipo; // preserva 'total'/'parcial': só as quantidades mudam
    return { ok: true, payload: novo };
  }

  for (const [chave, valorOriginal] of camposEditaveis(original)) {
    const valor = rascunho[chave];
    if (typeof valorOriginal === 'number') {
      const n = lerNumero(valor);
      if (!Number.isFinite(n)) return { ok: false, campo: chave, erro: `Informe um número válido em "${chave}".` };
      novo[chave] = n;
    } else if (typeof valorOriginal === 'boolean') {
      novo[chave] = Boolean(valor);
    } else if (valorOriginal === null) {
      novo[chave] = valor === '' ? null : valor;
    } else {
      novo[chave] = valor;
    }
  }
  return { ok: true, payload: novo };
}

/**
 * Pode abrir "Corrigir"? Se o núcleo informar `editavel` no item, vale o que
 * ele disser; senão, depende de haver algo editável no payload (e o núcleo
 * ainda valida com `Executor.validarCorrecao` ao salvar).
 */
export function podeCorrigir(item: ItemOutboxVisivel): boolean {
  const editavel = (item as ItemOutboxVisivel & { editavel?: boolean }).editavel;
  if (editavel === false) return false;
  const tipo = tipoFormulario(item);
  if (tipo === 'batida' && ingredientesDe(item.payload).length > 0) return true;
  if (tipo === 'transferencia' && (item.payload as { quantidade_total?: unknown } | null)?.quantidade_total !== undefined) return true;
  return camposEditaveis(item.payload).length > 0;
}

/**
 * O ajuste de quantidade do item: aninhado em `ajuste_quantidade` (`lote_editar`
 * antigo) ou nos campos do próprio payload (`lote_ajustar_quantidade`, issue #44).
 */
function ajusteDoPayload(
  tipo: string | undefined,
  payload: unknown,
): { aninhado: boolean; nova: number } | null {
  const p = payload as Record<string, unknown> | null;
  if (!p) return null;
  const aninhado = p.ajuste_quantidade as { nova_quantidade?: unknown } | undefined;
  if (aninhado) {
    const nova = Number(aninhado.nova_quantidade);
    return Number.isFinite(nova) ? { aninhado: true, nova } : null;
  }
  if (tipo === 'lote_ajustar_quantidade') {
    const nova = Number(p.nova_quantidade);
    return Number.isFinite(nova) ? { aninhado: false, nova } : null;
  }
  return null;
}

/** Conflito de quantidade: o lote mudou desde que o formulário foi aberto. */
export function ajusteEmConflito(
  item: Pick<ItemOutboxVisivel, 'erro' | 'payload'> & { tipo?: string },
): { novaQuantidade: number; payload: Record<string, unknown>; tipo?: string } | null {
  if (item.erro?.codigo !== 'CONFLITO_QUANTIDADE') return null;
  const ajuste = ajusteDoPayload(item.tipo, item.payload);
  if (!ajuste) return null;
  return { novaQuantidade: ajuste.nova, payload: item.payload as Record<string, unknown>, tipo: item.tipo };
}

/**
 * Mesmo ajuste, confirmado pelo usuário depois de ver a contagem atual do
 * servidor (`atual`): a base passa a ser ESSA contagem, nunca some. Se o lote
 * mudar de novo antes do envio, o servidor devolve conflito outra vez (jamais
 * sobrescreve em silêncio). A lista `itens_na_base` zera: a base já é a do servidor.
 */
export function payloadAjusteConfirmado(payload: Record<string, unknown>, atual: number): Record<string, unknown> {
  const rebaseado = { quantidade_base: atual, itens_na_base: [] as string[] };
  if (payload.ajuste_quantidade) {
    return { ...payload, ajuste_quantidade: { ...(payload.ajuste_quantidade as Record<string, unknown>), ...rebaseado } };
  }
  return { ...payload, ...rebaseado };
}
