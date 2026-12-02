import type { LotacaoDoPastoConsultada } from '@central/aplicacao';

export type TextosPorPasto = Readonly<Record<string, string>>;

export function estaForaDaFaixa(pasto: LotacaoDoPastoConsultada): boolean {
  return (
    pasto.situacao === 'calculada' &&
    pasto.lotacao.situacao === 'ocupado' &&
    pasto.lotacao.classificacao.faixa !== 'verde'
  );
}

export function cabecasDoPasto(pasto: LotacaoDoPastoConsultada): number {
  if (pasto.situacao === 'sem_parametros') return pasto.cabecas;
  return pasto.lotacao.situacao === 'vazio' ? 0 : pasto.lotacao.cabecas;
}

export function filtrarPastos(
  pastos: ReadonlyArray<LotacaoDoPastoConsultada>,
  filtro: { readonly busca: string; readonly soForaDaFaixa: 'sim' | 'nao' },
): ReadonlyArray<LotacaoDoPastoConsultada> {
  const busca = filtro.busca.trim().toLocaleLowerCase('pt-BR');
  return pastos.filter(
    (pasto) =>
      (filtro.soForaDaFaixa === 'nao' || estaForaDaFaixa(pasto)) &&
      (busca === '' || pasto.nome.toLocaleLowerCase('pt-BR').includes(busca)),
  );
}
