import type { RascunhoDaVoz, RascunhoTranscrito, TranscritorDaVoz } from '@central/aplicacao';
import { geradorDeIdDoAparelho } from '../ids.ts';
import { transcritorDaVozExemplo } from '../memoria/transcritorDaVozExemplo.ts';
import type { BancoDoAparelho } from './bancoDoAparelho.ts';
import { relogioDoAparelho } from '../relogio.ts';

type Sessao = {
  readonly id: string;
  readonly gravador: MediaRecorder | null;
  readonly partes: Blob[];
  readonly fluxo: MediaStream | null;
};

function criarGravador(janela: Window, fluxo: MediaStream): MediaRecorder | null {
  const medidor = janela.MediaRecorder;
  return medidor === undefined ? null : new medidor(fluxo);
}

function pararFluxo(sessao: Sessao): Promise<Blob | null> {
  const { gravador, partes, fluxo } = sessao;
  const encerrar = () => {
    fluxo?.getTracks().forEach((track) => {
      track.stop();
    });
    return partes.length === 0 ? null : new Blob(partes, { type: 'audio/webm' });
  };
  if (gravador === null || gravador.state === 'inactive') return Promise.resolve(encerrar());
  return new Promise((resolver) => {
    gravador.addEventListener('stop', () => {
      resolver(encerrar());
    });
    gravador.stop();
  });
}

export function criarGravadorDaVozDoNavegador(banco: BancoDoAparelho, janela: Window): TranscritorDaVoz {
  const sessoes = new Map<string, Sessao>();
  return {
    comecar: async () => {
      const id = geradorDeIdDoAparelho.gerar();
      const fluxo = await janela.navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
      const gravador = fluxo === null ? null : criarGravador(janela, fluxo);
      if (fluxo !== null && gravador !== null) {
        gravador.start();
        gravador.addEventListener('dataavailable', (evento) => {
          if (evento.data.size > 0) sessoes.get(id)?.partes.push(evento.data);
        });
      }
      sessoes.set(id, { id, gravador, partes: [], fluxo });
      return true;
    },
    parar: async (fazendaId, duracaoEmSegundos) => {
      const sessao = [...sessoes.values()].at(-1);
      const audio = sessao === undefined ? null : await pararFluxo(sessao);
      if (sessao !== undefined) sessoes.delete(sessao.id);
      const gravadoEm = new Date(relogioDoAparelho.agora()).toISOString();
      const id = geradorDeIdDoAparelho.gerar();
      await banco.audios.put({ id, fazendaId, duracaoEmSegundos, gravadoEm, transcricao: null, audio });
      return { id, duracaoEmSegundos, gravadoEm };
    },
    transcreverPendentes: async (fazendaId, tela) => {
      const pendentes = await banco.audios.where('fazendaId').equals(fazendaId).toArray();
      const semTexto = pendentes.filter(({ transcricao }) => transcricao === null);
      const transcricos: RascunhoTranscrito[] = [];
      for (const pendente of semTexto) {
        const rascunho = await transcritorDaVozExemplo.transcrever(tela, pendente.duracaoEmSegundos);
        await banco.audios.update(pendente.id, { transcricao: rascunho.transcricao });
        transcricos.push({
          audio: { id: pendente.id, duracaoEmSegundos: pendente.duracaoEmSegundos, gravadoEm: pendente.gravadoEm },
          rascunho,
        });
      }
      return transcricos;
    },
    transcrever: (tela, duracaoEmSegundos): Promise<RascunhoDaVoz> =>
      transcritorDaVozExemplo.transcrever(tela, duracaoEmSegundos),
  };
}
