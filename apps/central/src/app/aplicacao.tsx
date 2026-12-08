import { useEffect, useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import type { CasosDeUsoDoCampo, RastreadorDeErros } from '@central/aplicacao';
import { ProvedorDoCampo } from '../funcionalidades/campo';
import type { Ambiente } from './ambiente';
import { Carregando } from './carregando';
import type { CasosDeUso } from './composicao';
import { contextoDaRota } from './contextoDoErro';
import { FalhaAoAbrirACentral } from './falhaAoAbrirACentral';
import { flags } from './flags';
import { ProvedorDeCasosDeUso } from './ProvedorDeCasosDeUso';
import { ProvedorDeRastreio } from './rastreioDaTela.tsx';
import { montarRotas } from './rotas';

type AplicacaoCarregada = {
  readonly casosDeUso: CasosDeUso;
  readonly campo: CasosDeUsoDoCampo;
  readonly rastreio: RastreadorDeErros;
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
  useEffect(() => {
    const aoRejeitar = (evento: PromiseRejectionEvent) => {
      void carregada.rastreio.capturar(evento.reason, contextoDaRota([], window.location.pathname));
    };
    window.addEventListener('unhandledrejection', aoRejeitar);
    return () => {
      window.removeEventListener('unhandledrejection', aoRejeitar);
    };
  }, [carregada.rastreio]);
  return (
    <ProvedorDeCasosDeUso casosDeUso={carregada.casosDeUso}>
      <ProvedorDoCampo campo={carregada.campo}>
        <ProvedorDeRastreio rastreio={carregada.rastreio}>
          <RouterProvider router={roteador} />
        </ProvedorDeRastreio>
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
          campo: modulo.comporCampoDoApp(ambiente.supabase, window),
          rastreio: modulo.comporRastreio(ambiente.rastreio, window.localStorage),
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
