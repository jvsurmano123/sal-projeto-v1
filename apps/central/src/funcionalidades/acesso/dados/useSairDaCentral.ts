import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CAMINHO_DE_ENTRAR } from '../caminhos';
import type { SituacaoDaSaida } from '../componentes/AcessoPeloAppAtual';

export function useSairDaCentral() {
  const { sairDaCentral } = useCasosDeUso();
  const navegar = useNavigate();
  const [situacao, setSituacao] = useState<SituacaoDaSaida>('parada');

  return {
    situacao,
    sair: () => {
      setSituacao('saindo');
      void sairDaCentral().then(() => navegar(CAMINHO_DE_ENTRAR, { replace: true }));
    },
  };
}
