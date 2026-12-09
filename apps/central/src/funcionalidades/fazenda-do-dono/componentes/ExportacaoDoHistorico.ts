import { useEffect } from 'react';
import { exportarRelatorio } from '../../comum/exportacao/relatorioDoHistorico.ts';
import { baixarPlanilhaXlsx } from '../../comum/exportacao/planilha.ts';
import type { OrigemDaLeitura } from '../portas.ts';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';
import { abasDaPlanilhaDaFazenda, nomeDaPlanilhaDaFazenda } from './planilhaDoHistoricoDaFazenda.ts';

export type ExportacaoVisivel = {
  readonly historico: HistoricoDeDistribuicoes;
  readonly visiveis: ReadonlyArray<DistribuicaoLancada>;
  readonly origem: OrigemDaLeitura;
};

const SEM_DADOS_REAIS = 'Indisponível: esta tela está com dados de exemplo. A exportação só sai de dados do banco.';

export function useExportacaoVisivel(exportacao: ExportacaoVisivel, aoMudar: (atual: ExportacaoVisivel) => void) {
  const { historico, visiveis, origem } = exportacao;
  useEffect(() => {
    aoMudar({ historico, visiveis, origem });
  }, [aoMudar, historico, visiveis, origem]);
}

const MENSAGEM_DO_PDF: Readonly<Record<string, string>> = {
  'Auditoria (PDF)': 'Auditoria em PDF gerada com os lançamentos do período.',
  'Desvios (PDF)': 'Desvios em PDF gerados com os lançamentos do período.',
};

export async function exportarDoHistorico(
  exportacao: ExportacaoVisivel | null,
  saida: string,
  fazendaId: string,
  avisar: (mensagem: string | null) => void,
) {
  if (exportacao === null) {
    avisar('Indisponível: a tabela ainda está carregando.');
    return;
  }
  if (exportacao.origem !== 'banco') {
    avisar(SEM_DADOS_REAIS);
    return;
  }
  const { inicio, fim } = exportacao.historico;
  const mensagemDoPdf = MENSAGEM_DO_PDF[saida];
  if (mensagemDoPdf !== undefined) {
    if (inicio === undefined || fim === undefined) {
      avisar('Indisponível: o período do histórico ainda não foi carregado.');
      return;
    }
    avisar(null);
    const resultado = await exportarRelatorio(
      fazendaId,
      saida === 'Auditoria (PDF)' ? 'auditoria' : 'desvios',
      inicio,
      fim,
    );
    avisar(
      resultado === 'gerado'
        ? mensagemDoPdf
        : resultado === 'sem_dados'
          ? 'Nada para exportar no período.'
          : resultado === 'sem_permissao'
            ? 'Indisponível: você não tem acesso a esta fazenda.'
            : 'Não foi possível gerar o PDF agora. Tente de novo.',
    );
    return;
  }
  const filtrado = { ...exportacao.historico, lancamentos: exportacao.visiveis };
  avisar(null);
  try {
    await baixarPlanilhaXlsx(nomeDaPlanilhaDaFazenda(filtrado), abasDaPlanilhaDaFazenda(filtrado));
    avisar('Planilha gerada com as linhas do filtro.');
  } catch {
    avisar('Não foi possível gerar a planilha agora. Tente de novo.');
  }
}
