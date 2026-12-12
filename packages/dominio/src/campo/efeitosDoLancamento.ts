import { emGramas, somarQuilosDoCampo } from './apoio.ts';
import type { LancamentoDoCampo } from './lancamento.ts';
import type {
  AcaoDoCampo,
  CamadaDoCampo,
  InsumoDoCampo,
  LinhaDoLote,
  LoteDoCampo,
  PacoteDoCampo,
  SuplementoDoCampo,
  VedacaoDoCampo,
} from './pacoteDoCampo.ts';

export type EfeitosDoLancamento = {
  readonly lotes: ReadonlyArray<Omit<LoteDoCampo, 'composicao' | 'codigo'>>;
  readonly composicoes: ReadonlyArray<LinhaDoLote & { readonly loteId: string }>;
  readonly insumos: ReadonlyArray<Pick<InsumoDoCampo, 'id' | 'quilos'>>;
  readonly suplementos: ReadonlyArray<Pick<SuplementoDoCampo, 'id' | 'sacos'>>;
  readonly camadas: ReadonlyArray<CamadaDoCampo>;
  readonly entradasSemPreco: ReadonlyArray<{ readonly insumoId: string; readonly quilos: number }>;
  readonly vedacoes: ReadonlyArray<VedacaoDoCampo>;
  readonly acoesFeitas: ReadonlyArray<Pick<AcaoDoCampo, 'id'>>;
};

function mudados<T extends { readonly id: string }>(
  antes: ReadonlyArray<T>,
  depois: ReadonlyArray<T>,
): ReadonlyArray<T> {
  return depois.filter((item) => antes.find(({ id }) => id === item.id) !== item);
}

function composicoesMudadas(antes: PacoteDoCampo, lote: LoteDoCampo): EfeitosDoLancamento['composicoes'] {
  const anterior = antes.lotes.find(({ id }) => id === lote.id)?.composicao ?? [];
  return mudados(anterior, lote.composicao).map((linha) => ({ ...linha, loteId: lote.id }));
}

function entradaSemPreco(
  antes: PacoteDoCampo,
  depois: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
): EfeitosDoLancamento['entradasSemPreco'] {
  if (lancamento.tipo !== 'estoque_entrada') return [];
  return mudados(antes.insumos, depois.insumos).flatMap(({ id, quilos }) => {
    const anterior = antes.insumos.find((insumo) => insumo.id === id)?.quilos ?? 0;
    const entrou = somarQuilosDoCampo(quilos, -anterior);
    return emGramas(entrou) > 0 ? [{ insumoId: id, quilos: entrou }] : [];
  });
}

export function efeitosEntrePacotes(antes: PacoteDoCampo, depois: PacoteDoCampo): EfeitosDoLancamento {
  const lotes = mudados(antes.lotes, depois.lotes);
  return {
    lotes: lotes.map(({ id, nome, pastoId, ativo }) => ({ id, nome, pastoId, ativo })),
    composicoes: lotes.flatMap((lote) => composicoesMudadas(antes, lote)),
    insumos: mudados(antes.insumos, depois.insumos).map(({ id, quilos }) => ({ id, quilos })),
    suplementos: mudados(antes.suplementos, depois.suplementos).map(({ id, sacos }) => ({ id, sacos })),
    camadas: mudados(antes.camadas, depois.camadas),
    entradasSemPreco: [],
    vedacoes: depois.vedacoes.filter((vedacao) => !antes.vedacoes.includes(vedacao)),
    acoesFeitas: mudados(antes.acoes, depois.acoes).map(({ id }) => ({ id })),
  };
}

export function efeitosDoLancamento(
  antes: PacoteDoCampo,
  depois: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
): EfeitosDoLancamento {
  return { ...efeitosEntrePacotes(antes, depois), entradasSemPreco: entradaSemPreco(antes, depois, lancamento) };
}
