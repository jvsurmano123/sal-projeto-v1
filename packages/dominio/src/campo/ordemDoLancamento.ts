import { agregadosDoLancamento, type FontesDosAgregados } from './agregadosDoLancamento.ts';
import { idDerivado } from './apoio.ts';
import { PASSO_DOS_IDS } from './aplicarTransferencia.ts';
import { dependeDeAlgum } from './dependenciaDoLancamento.ts';
import type { LancamentoDoCampo } from './lancamento.ts';

type Efeito = 'tira' | 'poe' | 'muda';

type Efeitos = ReadonlyMap<string, Efeito>;

export type LancamentosParados = {
  readonly recusados: Map<string, LancamentoDoCampo>;
  readonly emEspera: Map<string, LancamentoDoCampo>;
};

export type MotivoDaParada = keyof LancamentosParados;

const SEM_FONTES: FontesDosAgregados = { formulas: [], lotes: [], calendarioSanitario: [], tratos: [] };

const calculados = new WeakMap<LancamentoDoCampo, Efeitos>();

const EFEITO_DO_TIPO: Readonly<Partial<Record<LancamentoDoCampo['tipo'], Efeito>>> = {
  distribuicao: 'tira',
  batida: 'tira',
  estoque_entrada: 'poe',
  estoque_baixa: 'tira',
  aplicacao_sanitaria: 'tira',
  trato_executado: 'tira',
};

function efeitoNoAgregado({ tipo, payload }: LancamentoDoCampo, agregado: string): Efeito {
  if ('corrigeLancamentoId' in payload && payload.corrigeLancamentoId !== undefined) return 'muda';
  if (tipo === 'batida' && agregado.startsWith('suplemento:')) return 'poe';
  return EFEITO_DO_TIPO[tipo] ?? 'muda';
}

function lotesCriados({ id, ...fato }: LancamentoDoCampo): ReadonlyArray<string> {
  if (fato.tipo === 'compra') return fato.payload.loteId === null ? [idDerivado(id, 1)] : [];
  if (fato.tipo === 'desmama') return fato.payload.loteDestinoId === null ? [idDerivado(id, 1)] : [];
  if (fato.tipo !== 'transferencia') return [];
  return fato.payload.destinos.map((_, posicao) => idDerivado(id, (posicao + 1) * PASSO_DOS_IDS));
}

function efeitosDaVisita(lancamento: LancamentoDoCampo): ReadonlyArray<readonly [string, Efeito]> {
  if (lancamento.tipo === 'acao_comentada') return [[`acao:${lancamento.payload.acaoId}`, 'tira']];
  if (!('visitaId' in lancamento.payload) || lancamento.payload.visitaId === null) return [];
  const visita = `visita:${lancamento.payload.visitaId}`;
  if (lancamento.tipo === 'visita_aberta') return [[visita, 'poe']];
  if (lancamento.tipo === 'visita_encerrada') return [[visita, 'muda']];
  const naVisita = [visita, 'tira'] as const;
  return lancamento.tipo === 'acao_gerada' ? [naVisita, [`acao:${lancamento.payload.acaoId}`, 'poe']] : [naVisita];
}

function efeitosDe(lancamento: LancamentoDoCampo): Efeitos {
  const conhecidos = calculados.get(lancamento);
  if (conhecidos !== undefined) return conhecidos;
  const agregados = [...Object.keys(lancamento.versoesConhecidas), ...agregadosDoLancamento(SEM_FONTES, lancamento)];
  const efeitos = new Map<string, Efeito>([
    ...agregados.map((agregado) => [agregado, efeitoNoAgregado(lancamento, agregado)] as const),
    ...lotesCriados(lancamento).map((id) => [`lote:${id}`, 'muda'] as const),
    ...efeitosDaVisita(lancamento),
  ]);
  calculados.set(lancamento, efeitos);
  return efeitos;
}

export function precisaVirDepois(lancamento: LancamentoDoCampo, anterior: LancamentoDoCampo): boolean {
  const antes = efeitosDe(anterior);
  return [...efeitosDe(lancamento)].some(([agregado, efeito]) => {
    const deAntes = antes.get(agregado);
    if (deAntes === undefined) return false;
    return deAntes === 'muda' || efeito === 'muda' || (deAntes === 'poe' && efeito === 'tira');
  });
}

export function semParados(): LancamentosParados {
  return { recusados: new Map(), emEspera: new Map() };
}

export function motivoParaEsperar(
  lancamento: LancamentoDoCampo,
  { recusados, emEspera }: LancamentosParados,
): MotivoDaParada | null {
  if (dependeDeAlgum(lancamento, new Set(emEspera.keys()))) return 'emEspera';
  if ([...emEspera.values()].some((anterior) => precisaVirDepois(lancamento, anterior))) return 'emEspera';
  return dependeDeAlgum(lancamento, new Set(recusados.keys())) ? 'recusados' : null;
}
