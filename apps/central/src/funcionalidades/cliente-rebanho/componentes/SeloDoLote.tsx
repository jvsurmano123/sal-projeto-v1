import type { SituacaoDoLoteDaTelaDeRebanho } from '@central/aplicacao';
import { SeloDeStatus, type EstadoDoSelo } from '@central/ui';
import { PALAVRA_DA_SITUACAO } from './rotulosDoRebanho.ts';

const ESTADOS: Record<SituacaoDoLoteDaTelaDeRebanho, EstadoDoSelo> = {
  enviado: 'ok',
  'nao-enviado': 'offline',
  'reversao-pendente': 'conflict',
  'com-problema': 'danger',
};

export function SeloDoLote({ situacao }: { readonly situacao: SituacaoDoLoteDaTelaDeRebanho }) {
  return <SeloDeStatus estado={ESTADOS[situacao]} palavra={PALAVRA_DA_SITUACAO[situacao]} />;
}
