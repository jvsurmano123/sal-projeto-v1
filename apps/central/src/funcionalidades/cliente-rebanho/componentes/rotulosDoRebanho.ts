import type { SituacaoDoLoteDaTelaDeRebanho, TipoDeEventoDoRebanhoDaTelaDeRebanho } from '@central/aplicacao';

export const TIPO_DO_EVENTO: Readonly<Record<TipoDeEventoDoRebanhoDaTelaDeRebanho, string>> = {
  nascimento: 'Nascimento',
  morte: 'Morte',
  transferencia: 'Transferência',
  ajuste: 'Ajuste',
};

export const PALAVRA_DA_SITUACAO: Readonly<Record<SituacaoDoLoteDaTelaDeRebanho, string>> = {
  enviado: 'Enviado',
  'nao-enviado': 'Não enviado',
  'reversao-pendente': 'Reversão pendente',
  'com-problema': 'Com problema',
};
