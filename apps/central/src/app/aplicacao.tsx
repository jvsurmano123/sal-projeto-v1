import { useEffect, useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import type { CasosDeUsoDoCampo } from '@central/aplicacao';
import { ProvedorDoCampo } from '../funcionalidades/campo';
import type { Ambiente } from './ambiente';
import { Carregando } from './carregando';
import type { CasosDeUso } from './composicao';
import { flags } from './flags';
import { ProvedorDeCasosDeUso } from './ProvedorDeCasosDeUso';
import { montarRotas } from './rotas';

type AplicacaoCarregada = {
  readonly casosDeUso: CasosDeUso;
  readonly campo: CasosDeUsoDoCampo;
};

function roteadorDaCentral(ambiente: Ambiente) {
  return createBrowserRouter(montarRotas({ flags, enderecoDoAppAtual: ambiente.enderecoDoAppAtual }));
}

export function Aplicacao({ ambiente }: { readonly ambiente: Ambiente }) {
  const [carregada, setCarregada] = useState<AplicacaoCarregada>();
  const [roteador] = useState(() => roteadorDaCentral(ambiente));

  useEffect(() => {
    let ativo = true;
    void import('./composicao').then((modulo) => {
      if (!ativo) return;
      setCarregada({
        casosDeUso: modulo.comporCasosDeUso(ambiente, window.localStorage),
        campo: modulo.comporCampo(ambiente, window),
      });
    });
    return () => {
      ativo = false;
    };
  }, [ambiente]);

  if (carregada === undefined) return <Carregando />;

  return (
    <ProvedorDeCasosDeUso casosDeUso={carregada.casosDeUso}>
      <ProvedorDoCampo campo={carregada.campo}>
        <RouterProvider router={roteador} />
      </ProvedorDoCampo>
    </ProvedorDeCasosDeUso>
  );
}
