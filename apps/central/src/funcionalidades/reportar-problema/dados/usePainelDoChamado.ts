import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { PARAMETRO_DO_CHAMADO } from '../caminhos.ts';
import type { AparelhoDoChamado, CapturaDaTela } from '../portas.ts';

type Estado =
  | { readonly tipo: 'fechado' }
  | { readonly tipo: 'capturando' }
  | { readonly tipo: 'aberto'; readonly captura: CapturaDaTela | null; readonly rota: string };

export function usePainelDoChamado(aparelho: AparelhoDoChamado) {
  const local = useLocation();
  const [busca, setBusca] = useSearchParams();
  const [estado, setEstado] = useState<Estado>({ tipo: 'fechado' });
  const emFoco = busca.get(PARAMETRO_DO_CHAMADO);

  const abrir = async () => {
    const rota = local.pathname;
    setEstado({ tipo: 'capturando' });
    const captura = await aparelho.capturarTela();
    setEstado({ tipo: 'aberto', captura, rota });
  };

  const fechar = () => {
    setEstado({ tipo: 'fechado' });
    if (emFoco === null) return;
    setBusca(
      (anterior) => {
        const proxima = new URLSearchParams(anterior);
        proxima.delete(PARAMETRO_DO_CHAMADO);
        return proxima;
      },
      { replace: true },
    );
  };

  const removerCaptura = () => {
    setEstado((anterior) => (anterior.tipo === 'aberto' ? { ...anterior, captura: null } : anterior));
  };

  return {
    capturando: estado.tipo === 'capturando',
    aberto: estado.tipo === 'aberto' || emFoco !== null,
    captura: estado.tipo === 'aberto' ? estado.captura : null,
    rota: estado.tipo === 'aberto' ? estado.rota : local.pathname,
    emFoco,
    abrir: () => {
      void abrir();
    },
    fechar,
    removerCaptura,
  };
}
