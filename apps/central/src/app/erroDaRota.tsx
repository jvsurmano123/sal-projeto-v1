import { useEffect, useRef, useState } from 'react';
import { useLocation, useMatches, useRevalidator, useRouteError } from 'react-router';
import { contextoDaRota } from './contextoDoErro.ts';
import { useRastreio } from './rastreioDaTela.tsx';
import { TelaDeErro } from './telaDeErro.tsx';

export function ErroDaRota() {
  const erro = useRouteError();
  const revalidar = useRevalidator();
  const partidas = useMatches();
  const local = useLocation();
  const rastreio = useRastreio();
  const [codigo, setCodigo] = useState<string | undefined>(undefined);
  const relatado = useRef(false);

  useEffect(() => {
    if (relatado.current) return;
    relatado.current = true;
    void rastreio.capturar(erro, contextoDaRota(partidas, local.pathname)).then(setCodigo);
  }, [erro, partidas, local.pathname, rastreio]);

  return (
    <div className="flex justify-center px-6 py-16">
      <TelaDeErro
        aoTentarDeNovo={() => {
          void revalidar.revalidate();
        }}
        codigo={codigo}
      />
    </div>
  );
}
