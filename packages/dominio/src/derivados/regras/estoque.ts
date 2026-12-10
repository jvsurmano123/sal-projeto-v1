import type { AlertaEsperado, EstoqueParaAlerta, LimitesDosAlertas } from '../tipos.ts';

const FORMATO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function formatar(valor: number): string {
  return FORMATO.format(valor);
}

export function estoqueAcabando({
  estoques,
  limites,
}: {
  readonly estoques: ReadonlyArray<EstoqueParaAlerta>;
  readonly limites: LimitesDosAlertas | null;
}): ReadonlyArray<AlertaEsperado> {
  if (limites === null) return [];
  return estoques.flatMap((estoque) => {
    if (estoque.consumoDiarioSacos <= 0) return [];
    const dias = estoque.saldoSacos / estoque.consumoDiarioSacos;
    if (dias >= limites.estoque.dias) return [];
    return [
      {
        tipo: 'estoque_acabando',
        origemId: estoque.suplementoId,
        gravidade: 'critico',
        titulo: `Estoque acabando · ${estoque.nome}`,
        detalhe: `Dura ${formatar(dias)} dias; o limite é ${String(limites.estoque.dias)} dias`,
      },
    ];
  });
}
