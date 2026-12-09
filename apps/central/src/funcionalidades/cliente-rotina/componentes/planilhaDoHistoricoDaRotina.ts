import type {
  DadosDoHistoricoDeDistribuicoesDaTelaDeRotina,
  LancamentoDeDistribuicaoDaTelaDeRotina,
} from '@central/aplicacao';
import { nomeDeAbaUnico, type AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';

const QUALIDADE: Readonly<Record<'boa' | 'ruim', string>> = { boa: 'Boa', ruim: 'Ruim' };

const ENVIO: Readonly<Record<LancamentoDeDistribuicaoDaTelaDeRotina['envio'], string>> = {
  enviado: 'Enviado',
  aparelho: 'No aparelho',
  revisao: 'Em revisão',
};

function qualidadeDe(lancamento: LancamentoDeDistribuicaoDaTelaDeRotina): string {
  return lancamento.qualidade === null ? 'Sem dado' : QUALIDADE[lancamento.qualidade];
}

function desvioDe(lancamento: LancamentoDeDistribuicaoDaTelaDeRotina): ReadonlyArray<string> {
  const motivos: string[] = [];
  if (lancamento.qualidade === 'ruim') motivos.push('Qualidade do cocho ruim');
  if (lancamento.sacosAntes !== null && lancamento.sacosAntes > 0)
    motivos.push('Sobra no cocho antes do abastecimento');
  if (lancamento.noMapa === 'nao') motivos.push('Lançado fora do pasto');
  if (lancamento.envio === 'revisao') motivos.push('Envio em revisão');
  return motivos;
}

function resumo(historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina): AbaDaPlanilha {
  return {
    nome: 'Resumo',
    colunas: [
      { titulo: 'Indicador', largura: 30 },
      { titulo: 'Valor', largura: 46 },
    ],
    linhas: [
      ['Período', historico.periodo],
      ['Lançamentos no filtro', historico.lancamentosNoFiltro],
      ['Sacos no período', historico.sacosNoPeriodo],
      ['Quilos por saco', historico.kgPorSaco],
      ['Pastos no total', historico.pastosNoTotal],
      ['Pastos sem distribuição', historico.pastosSemDistribuicao.join(', ')],
      ['Atualizado há (minutos)', historico.atualizadoHaMinutos],
    ],
  };
}

function lancamentos(historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina): AbaDaPlanilha {
  return {
    nome: 'Lançamentos',
    colunas: [
      { titulo: 'Data', largura: 18 },
      { titulo: 'Retiro', largura: 20 },
      { titulo: 'Pasto', largura: 22 },
      { titulo: 'Sacos antes', largura: 12 },
      { titulo: 'Sacos adicionados', largura: 16 },
      { titulo: 'Reservatório', largura: 18 },
      { titulo: 'Qualidade', largura: 12 },
      { titulo: 'No mapa', largura: 10 },
      { titulo: 'Envio', largura: 14 },
    ],
    linhas: historico.lancamentos.map((lancamento) => [
      lancamento.data,
      lancamento.retiro,
      lancamento.pasto,
      lancamento.sacosAntes,
      lancamento.sacosAdicionados,
      lancamento.reservatorio,
      qualidadeDe(lancamento),
      lancamento.noMapa === 'sim' ? 'Sim' : 'Não',
      ENVIO[lancamento.envio],
    ]),
  };
}

function desvios(historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina): AbaDaPlanilha {
  const comDesvio = historico.lancamentos.filter((lancamento) => desvioDe(lancamento).length > 0);
  return {
    nome: 'Desvios',
    colunas: [
      { titulo: 'Data', largura: 18 },
      { titulo: 'Retiro', largura: 20 },
      { titulo: 'Pasto', largura: 22 },
      { titulo: 'Sacos adicionados', largura: 16 },
      { titulo: 'Desvio', largura: 54 },
    ],
    linhas: comDesvio.map((lancamento) => [
      lancamento.data,
      lancamento.retiro,
      lancamento.pasto,
      lancamento.sacosAdicionados,
      desvioDe(lancamento).join(' · '),
    ]),
  };
}

const ABAS_FIXAS = ['Resumo', 'Lançamentos', 'Desvios'];

function porRetiro(historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina): ReadonlyArray<AbaDaPlanilha> {
  const usados = new Set(ABAS_FIXAS.map((nome) => nome.toLocaleLowerCase('pt-BR')));
  return historico.retiros.flatMap((retiro) => {
    const doRetiro = historico.lancamentos.filter((lancamento) => lancamento.retiro === retiro);
    if (doRetiro.length === 0) return [];
    return [
      {
        nome: nomeDeAbaUnico(retiro, usados),
        colunas: [
          { titulo: 'Data', largura: 18 },
          { titulo: 'Pasto', largura: 24 },
          { titulo: 'Sacos adicionados', largura: 16 },
          { titulo: 'Qualidade', largura: 12 },
          { titulo: 'Envio', largura: 14 },
        ],
        linhas: doRetiro.map((lancamento) => [
          lancamento.data,
          lancamento.pasto,
          lancamento.sacosAdicionados,
          qualidadeDe(lancamento),
          ENVIO[lancamento.envio],
        ]),
      },
    ];
  });
}

export function abasDaPlanilhaDaRotina(
  historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina,
): ReadonlyArray<AbaDaPlanilha> {
  return [resumo(historico), lancamentos(historico), desvios(historico), ...porRetiro(historico)];
}

export function nomeDaPlanilhaDaRotina(historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina): string {
  return `distribuicoes-${historico.periodo.replaceAll(/[^\d]+/g, '-').replace(/-+$/, '')}.xlsx`;
}
