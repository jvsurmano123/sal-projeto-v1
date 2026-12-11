import type { DespesaDoConsultor, DespesaParte } from './despesa.ts';

const BASE_DECIMAL = 10;
const CASAS_DO_CENTAVO = 2;
const ESCALA_DO_CENTAVO = 100;

function centavos(valor: number): number {
  return Math.round(valor * BASE_DECIMAL ** CASAS_DO_CENTAVO) / BASE_DECIMAL ** CASAS_DO_CENTAVO;
}

export function valorDeUmaDespesa(despesa: DespesaDoConsultor): number {
  return despesa.valor ?? 0;
}

export function totaisDasDespesas(despesas: ReadonlyArray<DespesaDoConsultor>) {
  const validas = despesas.filter((despesa) => despesa.situacao !== 'anulada' && despesa.situacao !== 'recusada');
  const repassado = validas
    .flatMap((despesa) =>
      despesa.partes.length === 0
        ? despesa.repassar
          ? [{ valor: valorDeUmaDespesa(despesa) }]
          : []
        : despesa.partes.filter((parte) => parte.repassar),
    )
    .reduce((soma, item) => soma + item.valor, 0);
  const total = validas.reduce((soma, despesa) => soma + valorDeUmaDespesa(despesa), 0);
  return {
    km: validas.reduce((soma, despesa) => soma + (despesa.km ?? 0), 0),
    valor: total,
    semComprovante: validas.filter((despesa) => despesa.categoria !== 'km' && despesa.fotoRef === null).length,
    repassado: Math.round(repassado * ESCALA_DO_CENTAVO) / ESCALA_DO_CENTAVO,
    absorvido: Math.round((total - repassado) * ESCALA_DO_CENTAVO) / ESCALA_DO_CENTAVO,
    aprovado: validas
      .filter((despesa) => despesa.situacao === 'aprovada')
      .reduce((soma, despesa) => soma + valorDeUmaDespesa(despesa), 0),
  };
}

export function partesEmIgualdade(valor: number, clientes: ReadonlyArray<string>): ReadonlyArray<DespesaParte> {
  if (clientes.length === 0) return [];
  const base = Math.floor((valor / clientes.length) * ESCALA_DO_CENTAVO) / ESCALA_DO_CENTAVO;
  return clientes.map((clienteId, indice) => ({
    id: null,
    clienteId,
    valor: indice === clientes.length - 1 ? centavos(valor - base * (clientes.length - 1)) : base,
    repassar: true,
  }));
}
