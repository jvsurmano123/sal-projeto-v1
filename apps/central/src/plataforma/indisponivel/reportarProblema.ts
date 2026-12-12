import { falha } from '@central/dominio';
import type { AdaptadoresDoReportarProblema } from '../../funcionalidades/reportar-problema/portas.ts';

const INDISPONIVEL = { codigo: 'indisponivel' } as const;

export const reportarProblemaIndisponivel: AdaptadoresDoReportarProblema = {
  aparelho: {
    capturarTela: () => Promise.resolve(null),
    lerDadosTecnicos: () => ({
      versao: 'local',
      aparelho: 'Aparelho não identificado',
      tela: 'Não informada',
      conexao: 'online',
      ultimoErro: null,
    }),
  },
  canal: {
    abrir: () => Promise.resolve(falha(INDISPONIVEL)),
    guardarCaptura: () => Promise.resolve(falha(INDISPONIVEL)),
    lerMeusChamados: () => Promise.resolve(falha(INDISPONIVEL)),
  },
};
