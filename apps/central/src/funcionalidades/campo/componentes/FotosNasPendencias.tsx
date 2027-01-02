import type { FotoNoAparelho } from '@central/aplicacao';
import { useState } from 'react';
import { useWifiNoCampo } from '../dados/useEnvioDasFotos.ts';
import { CartaoDaFoto } from './CartaoDaFoto.tsx';
import { esperaOLancamento } from './estadoDaFaixa.ts';
import { FilaDeFotos } from './FilaDeFotos.tsx';

function vaiTentarDeNovo(noAparelho: FotoNoAparelho): boolean {
  const { caso, foto } = noAparelho;
  return caso === 'aguardando' && foto.situacao === 'falhou' && !esperaOLancamento(noAparelho);
}

export function FotosNasPendencias({ fotos }: { readonly fotos: ReadonlyArray<FotoNoAparelho> }) {
  const emWifi = useWifiNoCampo();
  const [aviso, setAviso] = useState({ vez: 0, texto: '' });
  const comProblema = fotos.filter(({ caso }) => caso !== 'aguardando');
  const anunciar = (texto: string) => {
    setAviso(({ vez }) => ({ vez: vez + 1, texto }));
    document.getElementById('titulo-tela')?.focus();
  };
  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {aviso.vez === 0 ? null : <span key={aviso.vez}>{aviso.texto}</span>}
      </p>
      {fotos.length === 0 ? null : (
        <section aria-labelledby="titulo-das-fotos" className="flex flex-col gap-3">
          <h2 id="titulo-das-fotos" className="font-body text-lg leading-6 font-semibold">
            Fotos
          </h2>
          <FilaDeFotos />
          {fotos.some(vaiTentarDeNovo) ? (
            <p className="text-base leading-5.5">
              {emWifi
                ? 'A foto não subiu. Tenta de novo sozinho; você pode tentar agora.'
                : 'A foto não subiu. Tenta de novo sozinho no Wi-Fi.'}
            </p>
          ) : null}
          {comProblema.length === 0 ? null : (
            <ul aria-label="Fotos que não sobem agora" className="flex flex-col gap-3">
              {comProblema.map((noAparelho) => (
                <CartaoDaFoto
                  key={noAparelho.foto.id}
                  noAparelho={noAparelho}
                  aoTrocar={() => {
                    anunciar('Foto trocada. Ela sobe no Wi-Fi.');
                  }}
                  aoFicarSem={() => {
                    anunciar('A resposta ficou sem a foto.');
                  }}
                />
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
