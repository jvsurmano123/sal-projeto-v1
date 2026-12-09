import { montarEmailDoConvite, type DadosDoEmailDeConvite } from '../modeloDoConvite.ts';
import type { EnviadorDeEmail } from '../portas.ts';

export type DependenciasDoConvitePorEmail = {
  readonly enviador: EnviadorDeEmail;
};

export type ConviteEnviado =
  { readonly enviado: true } | { readonly enviado: false; readonly motivo: 'email_nao_configurado' | 'falha_no_envio' };

export function criarEnviarConvitePorEmail(dependencias: DependenciasDoConvitePorEmail) {
  return async (convite: DadosDoEmailDeConvite): Promise<ConviteEnviado> => {
    const enviado = await dependencias.enviador.enviar(montarEmailDoConvite(convite));
    if (enviado.ok) return { enviado: true };
    return {
      enviado: false,
      motivo: enviado.erro.codigo === 'email_nao_configurado' ? 'email_nao_configurado' : 'falha_no_envio',
    };
  };
}
