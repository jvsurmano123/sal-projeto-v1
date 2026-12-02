import type { CodigosDeReserva } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type GeracaoDosCodigos = 'parada' | 'gerando';

export function useCodigosDeReserva(iniciais: CodigosDeReserva) {
  const { gerarCodigosDeReserva } = useCasosDeUso();
  const [codigos, setCodigos] = useState<CodigosDeReserva>(iniciais);
  const [geracao, setGeracao] = useState<GeracaoDosCodigos>('parada');

  return {
    codigos,
    geracao,
    gerarDeNovo: () => {
      setGeracao('gerando');
      void gerarCodigosDeReserva().then((resultado) => {
        setGeracao('parada');
        setCodigos(resultado.ok ? { tipo: 'gerados', codigos: resultado.valor } : { tipo: 'nao_gerados' });
      });
    },
  };
}
