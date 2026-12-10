import type { MensagemDeEmail, Resultado } from '@central/dominio';

export type ErroDeEnvioDeEmail =
  | { readonly codigo: 'email_nao_configurado' }
  | { readonly codigo: 'destinatario_interno' }
  | { readonly codigo: 'resposta_do_fornecedor_invalida' }
  | { readonly codigo: 'falha_do_fornecedor'; readonly situacao: number }
  | { readonly codigo: 'tempo_esgotado' };

export type EnviadorDeEmail = {
  readonly enviar: (mensagem: MensagemDeEmail) => Promise<Resultado<null, ErroDeEnvioDeEmail>>;
};
