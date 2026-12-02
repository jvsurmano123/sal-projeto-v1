import type { PastoDaLista, RetiroDaLista } from '@central/aplicacao';

export const FILTROS_DE_FAIXA = [
  { id: 'acima', rotulo: 'Acima', cor: 'bg-status-danger' },
  { id: 'atencao', rotulo: 'Atenção', cor: 'bg-status-warning' },
  { id: 'dentro', rotulo: 'Dentro', cor: 'bg-status-ok' },
  { id: 'vedado', rotulo: 'Vedado', cor: 'bg-status-offline' },
  { id: 'a_revisar', rotulo: 'A revisar', cor: 'bg-status-estimated' },
] as const;

export type FaixaDoFiltro = (typeof FILTROS_DE_FAIXA)[number]['id'];

export type FaixaDoPasto = FaixaDoFiltro | 'sem_gado';

const FAIXA_DA_CLASSIFICACAO = { verde: 'dentro', amarelo: 'atencao', vermelho: 'acima' } as const;

export function faixaDoPasto({ lotacao }: PastoDaLista): FaixaDoPasto {
  if (lotacao.situacao === 'sem_parametros') return 'a_revisar';
  switch (lotacao.lotacao.situacao) {
    case 'vedado':
      return 'vedado';
    case 'vazio':
      return 'sem_gado';
    case 'ocupado':
      return FAIXA_DA_CLASSIFICACAO[lotacao.lotacao.classificacao.faixa];
  }
}

export function ehFaixaDoFiltro(texto: string | null): texto is FaixaDoFiltro {
  return FILTROS_DE_FAIXA.some((filtro) => filtro.id === texto);
}

export type Filtros = {
  readonly busca: string;
  readonly retiroId: string | undefined;
  readonly faixa: FaixaDoFiltro | undefined;
};

function bateComABusca(pasto: PastoDaLista, retiro: RetiroDaLista, busca: string): boolean {
  const procurado = busca.trim().toLocaleLowerCase('pt-BR');
  if (procurado === '') return true;
  return [pasto.nome, retiro.nome, ...pasto.lotes.map((lote) => lote.nome)].some((texto) =>
    texto.toLocaleLowerCase('pt-BR').includes(procurado),
  );
}

export function filtrarPastos(
  retiros: ReadonlyArray<RetiroDaLista>,
  filtros: Filtros,
  porFaixa: 'com_faixa' | 'sem_faixa',
): ReadonlyArray<RetiroDaLista> {
  return retiros
    .filter((retiro) => filtros.retiroId === undefined || retiro.retiroId === filtros.retiroId)
    .map((retiro) => ({
      ...retiro,
      pastos: retiro.pastos.filter(
        (pasto) =>
          bateComABusca(pasto, retiro, filtros.busca) &&
          (porFaixa === 'sem_faixa' || filtros.faixa === undefined || faixaDoPasto(pasto) === filtros.faixa),
      ),
    }))
    .filter((retiro) => retiro.pastos.length > 0);
}

export function contarPastos(retiros: ReadonlyArray<RetiroDaLista>): number {
  return retiros.reduce((total, retiro) => total + retiro.pastos.length, 0);
}
