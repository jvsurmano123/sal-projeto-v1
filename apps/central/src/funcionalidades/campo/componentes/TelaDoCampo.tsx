import { CabecalhoDeTela } from '@central/ui';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ApoioDaTela } from '../../casca/componentes/ApoioDaTela.tsx';
import { FaixaDoAmbienteDeValidacao } from '../../casca/componentes/FaixaDoAmbienteDeValidacao.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useFotosAguardando } from '../dados/useFotosDoCampo.ts';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { estadoDaFaixa, filaDeOutrasPessoas } from './estadoDaFaixa.ts';
import { FaixaDeOutrasPessoas } from './FaixaDeOutrasPessoas.tsx';
import { FaixaDeSincronizacao, FaixaDoModoCorrecao } from './FaixaDeSincronizacao.tsx';
import { diaCurto } from './formatos.ts';

export type PropsTelaDoCampo = {
  readonly titulo?: string;
  readonly subtitulo?: string;
  readonly voltarPara?: string;
  readonly cabecalho?: ReactNode;
  readonly rodape?: ReactNode;
  readonly children: ReactNode;
};

export function FaixasDoCampo() {
  const { campo, perfil, online, semSinalDesde, envio, fazendaId, modoCorrecao } = useFazendaNoCampo();
  const fotos = useFotosAguardando();
  const { agora } = useCasosDoCampo();
  const estado = estadoDaFaixa({
    fila: campo.fila,
    autorId: perfil.usuarioId,
    online,
    enviando: envio.tipo === 'enviando',
    envioFalhou: envio.tipo === 'falhou',
    totalDoEnvio: envio.tipo === 'enviando' ? envio.totalNoInicio : 0,
    ultimoEnvioEm: envio.ultimoEnvioEm,
    agora: agora(),
  });
  return (
    <>
      <FaixaDeSincronizacao
        estado={estado}
        momento={{ agora: agora(), semSinalDesde }}
        para={`/campo/${fazendaId}/pendencias`}
        fotos={fotos.length}
      />
      <FaixaDeOutrasPessoas
        pessoas={filaDeOutrasPessoas(campo.fila, perfil.usuarioId)}
        para={`/campo/${fazendaId}/pendencias`}
      />
      {modoCorrecao === null ? null : <FaixaDoModoCorrecao dia={diaCurto(modoCorrecao)} />}
    </>
  );
}

export function TelaDoCampo({ titulo, subtitulo, voltarPara, cabecalho, rodape, children }: PropsTelaDoCampo) {
  const navegar = useNavigate();
  const { fazendaId } = useFazendaNoCampo();
  const topoRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const topo = topoRef.current;
    if (topo === null) return;
    const raiz = document.documentElement;
    const folgaAnterior = raiz.style.scrollPaddingTop;
    const ajustar = () => {
      raiz.style.scrollPaddingTop = `${String(topo.getBoundingClientRect().height)}px`;
    };
    ajustar();
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(ajustar);
    observador?.observe(topo);
    window.addEventListener('resize', ajustar);
    return () => {
      observador?.disconnect();
      window.removeEventListener('resize', ajustar);
      raiz.style.scrollPaddingTop = folgaAnterior;
    };
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <FaixaDoAmbienteDeValidacao />
      <div ref={topoRef} className="sticky top-0 z-20 bg-background">
        {cabecalho ??
          (titulo === undefined ? null : (
            <CabecalhoDeTela
              titulo={titulo}
              {...(subtitulo === undefined ? {} : { subtitulo })}
              acao={<ApoioDaTela densidade="campo" />}
              aoVoltar={() => {
                void navegar(voltarPara ?? `/campo/${fazendaId}`);
              }}
            />
          ))}
        <FaixasDoCampo />
      </div>
      <main
        id="conteudo"
        className={`flex grow flex-col gap-4 px-4 pt-4 ${rodape === undefined ? 'pb-6' : 'pb-[calc(7.5rem+env(safe-area-inset-bottom))]'}`}
      >
        {children}
      </main>
      {rodape === undefined ? null : <div className="sticky bottom-0">{rodape}</div>}
    </div>
  );
}
