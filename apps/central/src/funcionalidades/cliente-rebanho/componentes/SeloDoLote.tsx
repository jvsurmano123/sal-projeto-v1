import type { SituacaoDoLoteDaTelaDeRebanho } from '@central/aplicacao';
import { SeloDeStatus, type EstadoDoSelo } from '@central/ui';

const SELOS: Record<SituacaoDoLoteDaTelaDeRebanho, { readonly estado: EstadoDoSelo; readonly palavra: string }> = {
  enviado: { estado: 'ok', palavra: 'Enviado' },
  'nao-enviado': { estado: 'offline', palavra: 'Não enviado' },
  'reversao-pendente': { estado: 'conflict', palavra: 'Reversão pendente' },
  'com-problema': { estado: 'danger', palavra: 'Com problema' },
};

export function SeloDoLote({ situacao }: { readonly situacao: SituacaoDoLoteDaTelaDeRebanho }) {
  const selo = SELOS[situacao];
  return <SeloDeStatus estado={selo.estado} palavra={selo.palavra} />;
}
