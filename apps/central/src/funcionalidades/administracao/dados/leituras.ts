import type { SugestaoParaAFazenda } from '@central/aplicacao';
import type { PedidoDeAprovacao } from '@central/dominio';

import { sucesso } from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from '../../comum';
import { diaDaGestao } from '../../comum/dados/hojeDaGestao.ts';

export function usePedidos(fazendaId: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const lerLancamentos = gestao.lerLancamentosAguardando;
      const [pedidos, lancamentos, nomes, eu] = await Promise.all([
        gestao.lerPedidos(fazendaId),
        lerLancamentos === undefined
          ? Promise.resolve(sucesso<ReadonlyArray<PedidoDeAprovacao>>([]))
          : lerLancamentos(fazendaId),
        gestao.lerNomes(fazendaId),
        gestao.quemSou(),
      ]);
      if (!pedidos.ok) return pedidos;
      if (!lancamentos.ok) return lancamentos;
      if (!nomes.ok) return nomes;
      return sucesso({ pedidos: pedidos.valor, lancamentos: lancamentos.valor, nomes: nomes.valor, eu });
    }, [gestao, fazendaId]),
  );
}

export function useEquipe(fazendaId: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const lerSocios = gestao.lerSociosDaFazenda;
      const [equipe, nomes, retiros, socios, eu] = await Promise.all([
        gestao.lerEquipe(fazendaId),
        gestao.lerNomes(fazendaId),
        gestao.lerRetiros(fazendaId),
        lerSocios === undefined ? Promise.resolve(sucesso<ReadonlyArray<string>>([])) : lerSocios(fazendaId),
        gestao.quemSou(),
      ]);
      if (!equipe.ok) return equipe;
      if (!nomes.ok) return nomes;
      if (!retiros.ok) return retiros;
      if (!socios.ok) return socios;
      return sucesso({ equipe: equipe.valor, nomes: nomes.valor, retiros: retiros.valor, socios: socios.valor, eu });
    }, [gestao, fazendaId]),
  );
}

export function useContratos() {
  const { gestao, consultarCarteira } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const [contratos, carteira, diasDoAviso] = await Promise.all([
        gestao.lerContratos(),
        consultarCarteira({ hoje: diaDaGestao(gestao.hoje()) }),
        gestao.lerDiasDoAvisoDeRenovacao?.() ?? sucesso(null),
      ]);
      if (!contratos.ok) return contratos;
      if (!carteira.ok) return carteira;
      if (!diasDoAviso.ok) return diasDoAviso;
      return sucesso({
        contratos: contratos.valor,
        fazendas: carteira.valor.fazendas,
        diasDoAviso: diasDoAviso.valor,
      });
    }, [gestao, consultarCarteira]),
  );
}

export function useSugestoesDaFazenda(fazendaId: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const lerSugestoes = gestao.lerSugestoesDaFazenda;
      const [sugestoes, nomes] = await Promise.all([
        lerSugestoes === undefined
          ? Promise.resolve(sucesso<ReadonlyArray<SugestaoParaAFazenda>>([]))
          : lerSugestoes(fazendaId),
        gestao.lerNomes(fazendaId),
      ]);
      if (!sugestoes.ok) return sugestoes;
      if (!nomes.ok) return nomes;
      return sucesso({ sugestoes: sugestoes.valor, nomes: nomes.valor });
    }, [gestao, fazendaId]),
  );
}
