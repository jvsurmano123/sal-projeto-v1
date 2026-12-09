import { useEffect } from 'react';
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

export async function exportarDoHistorico(
  exportacao: ExportacaoVisivel | null,
  saida: string,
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
  if (saida !== 'Planilha (XLSX)') {
    avisar('Indisponível: o relatório em PDF é gerado no servidor e a publicação dele ainda não aconteceu.');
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
