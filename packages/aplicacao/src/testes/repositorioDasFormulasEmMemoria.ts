import type {
  ErroDaGravacaoDaFormula,
  FormulaGravada,
  FormulaLida,
  RepositorioDasFormulas,
  RequisicaoDeFormula,
  RequisicaoDeVersao,
  VersaoDaFormulaLida,
} from '../nutricao/formulas.ts';

const DIGITOS_DO_ID = 12;

type Mapa = Map<string, FormulaLida>;

export type RepositorioDasFormulasEmMemoria = RepositorioDasFormulas & {
  readonly atuais: () => ReadonlyArray<FormulaLida>;
  readonly versoesDe: (suplementoId: string) => ReadonlyArray<VersaoDaFormulaLida>;
};

function gravada(formula: FormulaLida): FormulaGravada {
  return { suplementoId: formula.suplementoId, versao: formula.versoes.at(-1)?.numero ?? 0 };
}

function versao(
  requisicao: RequisicaoDeFormula | RequisicaoDeVersao,
  numero: number,
  motivo: string,
): VersaoDaFormulaLida {
  return {
    numero,
    vigenteDesde: '2026-12-10',
    motivo,
    ingredientes: requisicao.ingredientes.map(({ insumoFazendaId, inclusao }) => ({
      insumoFazendaId,
      nome: insumoFazendaId,
      inclusao,
    })),
  };
}

function criarNoMapa(mapa: Mapa, requisicao: RequisicaoDeFormula): FormulaGravada {
  const formula: FormulaLida = {
    suplementoId: `00000000-0000-4000-8000-${String(mapa.size + 1).padStart(DIGITOS_DO_ID, '0')}`,
    nome: requisicao.suplemento.nome,
    tipo: requisicao.suplemento.tipo,
    consumoReferenciaGramas: requisicao.suplemento.consumoReferenciaGramas,
    usadoEmPanPublicado: 'nao',
    versoes: [versao(requisicao, 1, 'manual')],
    lotes: requisicao.lotes,
  };
  mapa.set(formula.suplementoId, formula);
  return gravada(formula);
}

function salvarNoMapa(
  mapa: Mapa,
  requisicao: RequisicaoDeVersao,
):
  | FormulaGravada
  | { readonly codigo: 'versao_fora_de_ordem'; readonly esperada: number }
  | { readonly codigo: 'suplemento_nao_encontrado'; readonly suplementoId: string } {
  const formula = mapa.get(requisicao.suplementoId);
  if (formula === undefined) return { codigo: 'suplemento_nao_encontrado', suplementoId: requisicao.suplementoId };
  const proxima = (formula.versoes.at(-1)?.numero ?? 0) + 1;
  if (requisicao.versaoEsperada !== proxima) return { codigo: 'versao_fora_de_ordem', esperada: proxima };
  const atualizada: FormulaLida = {
    ...formula,
    versoes: [...formula.versoes, versao(requisicao, proxima, requisicao.motivo)],
  };
  mapa.set(atualizada.suplementoId, atualizada);
  return gravada(atualizada);
}

function escolherNoMapa(
  mapa: Mapa,
  requisicao: { readonly suplementoId: string; readonly lotes: ReadonlyArray<string> },
) {
  const formula = mapa.get(requisicao.suplementoId);
  if (formula === undefined) return undefined;
  const atualizada: FormulaLida = { ...formula, lotes: [...requisicao.lotes] };
  mapa.set(atualizada.suplementoId, atualizada);
  return gravada(atualizada);
}

function excluirDoMapa(
  mapa: Mapa,
  suplementoId: string,
): { readonly ok: true } | { readonly ok: false; readonly erro: ErroDaGravacaoDaFormula } {
  const formula = mapa.get(suplementoId);
  if (formula === undefined) return { ok: false as const, erro: { codigo: 'suplemento_nao_encontrado', suplementoId } };
  if (formula.usadoEmPanPublicado === 'sim')
    return { ok: false as const, erro: { codigo: 'suplemento_usado_em_pan_publicado' } };
  mapa.delete(suplementoId);
  return { ok: true as const };
}

export function criarRepositorioDasFormulasEmMemoria(
  iniciais: ReadonlyArray<FormulaLida> = [],
): RepositorioDasFormulasEmMemoria {
  const mapa: Mapa = new Map(iniciais.map((formula) => [formula.suplementoId, formula]));
  return {
    atuais: () => [...mapa.values()],
    versoesDe: (suplementoId) => mapa.get(suplementoId)?.versoes ?? [],
    ler: () => Promise.resolve({ ok: true, valor: [...mapa.values()] }),
    criar: (requisicao) => Promise.resolve({ ok: true, valor: criarNoMapa(mapa, requisicao) }),
    salvarVersao: (requisicao) => {
      const resultado = salvarNoMapa(mapa, requisicao);
      return Promise.resolve('codigo' in resultado ? { ok: false, erro: resultado } : { ok: true, valor: resultado });
    },
    escolherLotes: (requisicao) => {
      const resultado = escolherNoMapa(mapa, requisicao);
      return Promise.resolve(
        resultado === undefined
          ? { ok: false, erro: { codigo: 'suplemento_nao_encontrado', suplementoId: requisicao.suplementoId } }
          : { ok: true, valor: resultado },
      );
    },
    excluir: (requisicao) => Promise.resolve(excluirDoMapa(mapa, requisicao.suplementoId)),
  };
}
