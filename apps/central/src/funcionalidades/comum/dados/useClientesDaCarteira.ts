import type { ClienteDaCarteira } from '@central/aplicacao';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { diaDaGestao } from './hojeDaGestao.ts';
import { useLeitura } from './useLeitura.ts';

const SEM_CLIENTES: ReadonlyArray<ClienteDaCarteira> = [];

export function useClientesDaCarteira() {
  const { consultarCarteira, gestao } = useCasosDeUso();
  const ler = useCallback(() => consultarCarteira({ hoje: diaDaGestao(gestao.hoje()) }), [consultarCarteira, gestao]);
  const { situacao, atualizar } = useLeitura(ler);
  return {
    clientes: situacao.tipo === 'pronta' ? situacao.valor.clientes : SEM_CLIENTES,
    situacao,
    atualizar,
  };
}
