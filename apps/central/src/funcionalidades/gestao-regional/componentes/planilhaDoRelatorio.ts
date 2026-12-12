import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import { percentualSeHouverBase } from './BarraDeCarga.tsx';
import { numeroOuSemBase } from './celulasDaPlanilha.ts';
import type { RelatorioGerencialDeExemplo } from '../tiposDosCustos.ts';

export function abasDaPlanilhaDoRelatorio(
  relatorio: RelatorioGerencialDeExemplo,
  secoes: ReadonlyArray<string>,
): ReadonlyArray<AbaDaPlanilha> {
  const incluidas = relatorio.secoes.filter(({ id }) => secoes.includes(id));
  const resumo: AbaDaPlanilha = {
    nome: 'Resumo',
    colunas: [
      { titulo: 'Item', largura: 24 },
      { titulo: 'Valor', largura: 80 },
    ],
    linhas: [
      ['Período', relatorio.periodo],
      ['Região', relatorio.regiao],
      ['Manchete', relatorio.manchete],
      ['Resumo', relatorio.resumo],
      ['Seções', incluidas.map(({ rotulo }) => rotulo).join(', ')],
      ['Gerado', relatorio.geradoEm],
    ],
  };
  const indicadores: AbaDaPlanilha = {
    nome: 'Indicadores',
    colunas: [
      { titulo: 'Indicador', largura: 36 },
      { titulo: 'Valor', largura: 24 },
    ],
    linhas: relatorio.indicadores.map(({ rotulo, valor }) => [rotulo, valor]),
  };
  const carga: AbaDaPlanilha = {
    nome: 'Carga da equipe',
    colunas: [
      { titulo: 'Consultor', largura: 26 },
      { titulo: 'Horas no mês', largura: 14 },
      { titulo: 'Capacidade-alvo (h)', largura: 18 },
      { titulo: 'Carga (%)', largura: 12 },
    ],
    linhas: relatorio.carga.map(({ nome, horas, capacidade }) => [
      nome,
      horas,
      numeroOuSemBase(capacidade),
      numeroOuSemBase(percentualSeHouverBase(horas, capacidade)),
    ]),
  };
  return [resumo, ...(secoes.includes('saude') ? [indicadores] : []), ...(secoes.includes('equipe') ? [carga] : [])];
}
