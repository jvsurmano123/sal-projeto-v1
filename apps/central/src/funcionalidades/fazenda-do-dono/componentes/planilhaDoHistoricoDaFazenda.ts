import { nomeDeAbaUnico, type AbaDaPlanilha, type LinhaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';

const COCHO: Readonly<Record<DistribuicaoLancada['cocho'], string>> = {
  boa: 'Boa',
  ruim: 'Ruim',
  sem_dado: 'Sem dado',
};

const SOBRA: Readonly<Record<DistribuicaoLancada['sobraAntes'], string>> = {
  sim: 'Sobra no cocho',
  nao: 'Cocho vazio',
  sem_dado: 'Sem dado',
};

const ENVIO: Readonly<Record<DistribuicaoLancada['envio'], string>> = {
  enviado: 'Enviado',
  aguardando: 'Aguardando',
  problema: 'Com problema',
};

function desfechoDoLancamento(lancamento: DistribuicaoLancada): ReadonlyArray<string> {
  const motivos: string[] = [];
  if (lancamento.cocho === 'ruim') motivos.push('Qualidade do cocho ruim');
  if (lancamento.sobraAntes === 'sim') motivos.push('Sobra no cocho antes do abastecimento');
  if (lancamento.localAlerta === 'sim') motivos.push('Lançado fora do pasto');
  if (lancamento.envio === 'problema') motivos.push('Envio com problema');
  return motivos;
}

function resumo(historico: HistoricoDeDistribuicoes): AbaDaPlanilha {
  const linhas: ReadonlyArray<LinhaDaPlanilha> = [
    ['Período', historico.periodo],
    ['Lançamentos', historico.totalDeLancamentos],
    ['Sacos distribuídos', historico.totalDeSacos],
    ['Peso do saco (kg)', historico.pesoDoSacoKg],
    ['Pastos atendidos', historico.pastosAtendidos],
    ['Pastos no total', historico.pastosTotal],
    ['Lançamentos com cocho ruim', historico.lancamentosComCochoRuim],
    ['Pastos sem distribuição', historico.pastosSemDistribuicao.join(', ')],
    ['Atualizado em', historico.atualizadoAs],
  ];
  return {
    nome: 'Resumo',
    colunas: [
      { titulo: 'Indicador', largura: 30 },
      { titulo: 'Valor', largura: 46 },
    ],
    linhas,
  };
}

function lancamentos(historico: HistoricoDeDistribuicoes): AbaDaPlanilha {
  return {
    nome: 'Lançamentos',
    colunas: [
      { titulo: 'Dia', largura: 18 },
      { titulo: 'Retiro', largura: 20 },
      { titulo: 'Pasto', largura: 22 },
      { titulo: 'Sacos', largura: 10 },
      { titulo: 'Cocho', largura: 12 },
      { titulo: 'Sobra antes', largura: 18 },
      { titulo: 'Local', largura: 18 },
      { titulo: 'Lançado por', largura: 22 },
      { titulo: 'Envio', largura: 14 },
    ],
    linhas: historico.lancamentos.map((lancamento) => [
      lancamento.dia,
      lancamento.retiro,
      lancamento.pasto,
      lancamento.sacos,
      COCHO[lancamento.cocho],
      SOBRA[lancamento.sobraAntes],
      lancamento.local,
      lancamento.lancadoPor,
      ENVIO[lancamento.envio],
    ]),
  };
}

function desvios(historico: HistoricoDeDistribuicoes): AbaDaPlanilha {
  const comDesvio = historico.lancamentos.filter((lancamento) => desfechoDoLancamento(lancamento).length > 0);
  return {
    nome: 'Desvios',
    colunas: [
      { titulo: 'Dia', largura: 18 },
      { titulo: 'Retiro', largura: 20 },
      { titulo: 'Pasto', largura: 22 },
      { titulo: 'Sacos', largura: 10 },
      { titulo: 'Lançado por', largura: 22 },
      { titulo: 'Desvio', largura: 52 },
    ],
    linhas: comDesvio.map((lancamento) => [
      lancamento.dia,
      lancamento.retiro,
      lancamento.pasto,
      lancamento.sacos,
      lancamento.lancadoPor,
      desfechoDoLancamento(lancamento).join(' · '),
    ]),
  };
}

const ABAS_FIXAS = ['Resumo', 'Lançamentos', 'Desvios'];

function porRetiro(historico: HistoricoDeDistribuicoes): ReadonlyArray<AbaDaPlanilha> {
  const usados = new Set(ABAS_FIXAS.map((nome) => nome.toLocaleLowerCase('pt-BR')));
  return historico.retiros.flatMap((retiro) => {
    const doRetiro = historico.lancamentos.filter((lancamento) => lancamento.retiro === retiro);
    if (doRetiro.length === 0) return [];
    return [
      {
        nome: nomeDeAbaUnico(retiro, usados),
        colunas: [
          { titulo: 'Dia', largura: 18 },
          { titulo: 'Pasto', largura: 24 },
          { titulo: 'Sacos', largura: 10 },
          { titulo: 'Cocho', largura: 12 },
          { titulo: 'Lançado por', largura: 22 },
        ],
        linhas: doRetiro.map((lancamento) => [
          lancamento.dia,
          lancamento.pasto,
          lancamento.sacos,
          COCHO[lancamento.cocho],
          lancamento.lancadoPor,
        ]),
      },
    ];
  });
}

export function abasDaPlanilhaDaFazenda(historico: HistoricoDeDistribuicoes): ReadonlyArray<AbaDaPlanilha> {
  return [resumo(historico), lancamentos(historico), desvios(historico), ...porRetiro(historico)];
}

export function nomeDaPlanilhaDaFazenda(historico: HistoricoDeDistribuicoes): string {
  return `distribuicoes-${historico.periodo.replaceAll(/[^\d]+/g, '-').replace(/-+$/, '')}.xlsx`;
}
