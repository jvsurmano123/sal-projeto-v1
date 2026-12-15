import type { ClienteDaCarteira } from '@central/aplicacao';

export type ClienteEmRisco = ClienteDaCarteira & { readonly faixa: 'amarelo' | 'vermelho' };

export function emRisco(cliente: ClienteDaCarteira): cliente is ClienteEmRisco {
  const saudeBaixa = cliente.faixa === 'amarelo' || cliente.faixa === 'vermelho';
  return saudeBaixa && cliente.renovacaoTom !== 'neutro';
}
