import type { Autenticador, CanalDaGestao, GeradorDeId, LeitorDaGestao, Relogio } from '@central/aplicacao';

export type AdaptadoresDaGestao = {
  readonly leitor: LeitorDaGestao;
  readonly canal: CanalDaGestao;
};

type DependenciasDaGestao = {
  readonly autenticador: Autenticador;
  readonly ids: GeradorDeId;
  readonly relogio: Relogio;
  readonly gestao: AdaptadoresDaGestao;
};

const TAMANHO_DO_DIA = 10;
const FUSO_DA_MAXIMA = 'America/Cuiaba';

export function ligarCasosDeUsoDaGestao({ autenticador, ids, relogio, gestao }: DependenciasDaGestao) {
  const formato = new Intl.DateTimeFormat('sv-SE', { timeZone: FUSO_DA_MAXIMA });
  return {
    gestao: {
      ...gestao.leitor,
      ...gestao.canal,
      novoId: ids.gerar,
      hoje: () => formato.format(relogio.agora()).slice(0, TAMANHO_DO_DIA),
      quemSou: async () => {
        const sessao = await autenticador.lerSessao();
        return sessao.tipo === 'ativa' ? sessao.sessao.usuarioId : null;
      },
    },
  };
}
