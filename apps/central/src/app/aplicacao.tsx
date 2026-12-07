import { useEffect, useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import type { CasosDeUsoDoCampo } from '@central/aplicacao';
import { ProvedorDoCampo } from '../funcionalidades/campo';
import type { Ambiente } from './ambiente';
import { Carregando } from './carregando';
import type { CasosDeUso } from './composicao';
import { FalhaAoAbrirACentral } from './falhaAoAbrirACentral';
import { flags } from './flags';
import { ProvedorDeCasosDeUso } from './ProvedorDeCasosDeUso';
import { montarRotas } from './rotas';

type AplicacaoCarregada = {
  readonly casosDeUso: CasosDeUso;
  readonly campo: CasosDeUsoDoCampo;
};

type CarregadorDaComposicao = () => Promise<typeof import('./composicao')>;

const carregarComposicao: CarregadorDaComposicao = () => import('./composicao');

function roteadorDaCentral(ambiente: Ambiente) {
  return createBrowserRouter(montarRotas({ flags, enderecoDoAppAtual: ambiente.enderecoDoAppAtual }));
}

function CentralCarregada({
  ambiente,
  carregada,
}: {
  readonly ambiente: Ambiente;
  readonly carregada: AplicacaoCarregada;
}) {
  const [roteador] = useState(() => roteadorDaCentral(ambiente));
  return (
    <ProvedorDeCasosDeUso casosDeUso={carregada.casosDeUso}>
      <ProvedorDoCampo campo={carregada.campo}>
        <RouterProvider router={roteador} />
      </ProvedorDoCampo>
    </ProvedorDeCasosDeUso>
  );
}

export function Aplicacao({
  ambiente,
  carregar = carregarComposicao,
}: {
  readonly ambiente: Ambiente;
  readonly carregar?: CarregadorDaComposicao;
}) {
  const [carregada, setCarregada] = useState<AplicacaoCarregada>();
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    carregar()
      .then((modulo) => {
        if (!ativo) return;
        setCarregada({
          casosDeUso: modulo.comporCasosDeUso(ambiente, window.localStorage),
          campo: modulo.comporCampo(ambiente, window),
        });
      })
      .catch(() => {
        if (ativo) setFalhou(true);
      });
    return () => {
      ativo = false;
    };
  }, [ambiente, carregar]);

  if (falhou) {
    return (
      <FalhaAoAbrirACentral
        aoRecarregar={() => {
          window.location.reload();
        }}
      />
    );
  }
  if (carregada === undefined) return <Carregando />;
  return <CentralCarregada ambiente={ambiente} carregada={carregada} />;
}
