import type { BatidaRecenteDaTelaDeEstoque } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';
import { TabelaDeLeitura, inteiroPtBr, type ColunaDeLeitura } from '../../cliente/index.ts';
import { reais } from './formatacao.ts';

function colunas(podeVerReais: 'sim' | 'nao'): ColunaDeLeitura<BatidaRecenteDaTelaDeEstoque>[] {
  const base: ColunaDeLeitura<BatidaRecenteDaTelaDeEstoque>[] = [
    { id: 'data', titulo: 'Data', tipo: 'texto', celula: (batida) => batida.data },
    { id: 'suplemento', titulo: 'Suplemento', tipo: 'texto', celula: (batida) => batida.suplemento },
    {
      id: 'sacos',
      titulo: 'Sacos',
      tipo: 'numero',
      celula: (batida) => `${inteiroPtBr(batida.sacos)} × ${inteiroPtBr(batida.kgPorSaco)} kg`,
    },
  ];
  const custo: ColunaDeLeitura<BatidaRecenteDaTelaDeEstoque>[] =
    podeVerReais === 'sim'
      ? [{ id: 'custo', titulo: 'Custo', tipo: 'numero', celula: (batida) => `${reais(batida.custoPorT)} / t` }]
      : [];
  const situacao: ColunaDeLeitura<BatidaRecenteDaTelaDeEstoque> = {
    id: 'situacao',
    titulo: 'Situação',
    tipo: 'texto',
    celula: (batida) =>
      batida.conflito === 'sim' ? (
        <SeloDeStatus estado="conflict" palavra="Conflito em revisão" />
      ) : (
        <SeloDeStatus estado="ok" palavra="Registrada" />
      ),
  };
  return [...base, ...custo, situacao];
}

export function TabelaDeBatidas(props: {
  readonly batidas: readonly BatidaRecenteDaTelaDeEstoque[];
  readonly podeVerReais: 'sim' | 'nao';
}) {
  return (
    <TabelaDeLeitura
      rotulo="Batidas recentes"
      colunas={colunas(props.podeVerReais)}
      linhas={props.batidas}
      chaveDaLinha={(batida) => batida.id}
      vazio="Nenhuma batida nos últimos dias."
    />
  );
}
