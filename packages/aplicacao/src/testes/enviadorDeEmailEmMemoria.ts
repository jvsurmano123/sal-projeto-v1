import { ehEmailDoDominioInterno, falha, sucesso, type MensagemDeEmail } from '@central/dominio';
import type { EnviadorDeEmail, ErroDeEnvioDeEmail } from '../email/portas.ts';

export type EnviadorDeEmailEmMemoria = EnviadorDeEmail & {
  readonly enviados: ReadonlyArray<MensagemDeEmail>;
};

export type OpcoesDoEnviadorEmMemoria = {
  readonly configurado?: boolean;
  readonly falha?: ErroDeEnvioDeEmail;
};

export function criarEnviadorDeEmailEmMemoria(opcoes: OpcoesDoEnviadorEmMemoria = {}): EnviadorDeEmailEmMemoria {
  const enviados: MensagemDeEmail[] = [];
  return {
    enviados,
    enviar: (mensagem) => {
      if (ehEmailDoDominioInterno(mensagem.para)) {
        return Promise.resolve(falha({ codigo: 'destinatario_interno' }));
      }
      if (opcoes.configurado === false) return Promise.resolve(falha({ codigo: 'email_nao_configurado' }));
      if (opcoes.falha !== undefined) return Promise.resolve(falha(opcoes.falha));
      enviados.push(mensagem);
      return Promise.resolve(sucesso(null));
    },
  };
}
