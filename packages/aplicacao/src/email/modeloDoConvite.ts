import { ASSUNTO_DO_CONVITE, VALIDADE_DO_CONVITE_EM_DIAS, type MensagemDeEmail } from '@central/dominio';

export type DadosDoEmailDeConvite = {
  readonly para: string;
  readonly quemConvidou: string;
  readonly papel: string;
  readonly regiao?: string;
  readonly link: string;
  readonly expiraEm: string;
};

const DATA_LONGA = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeZone: 'America/Sao_Paulo',
});

function ondeAtua(regiao: string | undefined): string {
  return regiao === undefined || regiao.trim() === '' ? '' : `, na região ${regiao}`;
}

export function montarEmailDoConvite(convite: DadosDoEmailDeConvite): MensagemDeEmail {
  const validade = DATA_LONGA.format(new Date(convite.expiraEm));
  return {
    para: convite.para,
    assunto: ASSUNTO_DO_CONVITE,
    texto: [
      'Olá!',
      `${convite.quemConvidou} convidou você para a Central Máxima como ${convite.papel}${ondeAtua(convite.regiao)}.`,
      `Abra o link para aceitar:\n${convite.link}`,
      `O link vale ${String(VALIDADE_DO_CONVITE_EM_DIAS)} dias, até ${validade}.`,
      'Se você não esperava este convite, ignore esta mensagem.',
    ].join('\n\n'),
  };
}
