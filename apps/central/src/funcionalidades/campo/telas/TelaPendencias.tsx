import type { ItemDaFila } from '@central/aplicacao';
import { CabecalhoDeTela, cn } from '@central/ui';
import { CircleX, CloudUpload, Download, Inbox, LoaderCircle, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { CartaoDaPendencia, type AcoesDoCartao } from '../componentes/CartaoDaPendencia.tsx';
import { descricaoDoLancamento } from '../componentes/descricaoDoLancamento.ts';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { filaDeOutrasPessoas } from '../componentes/estadoDaFaixa.ts';
import { FilaDeOutrasPessoas } from '../componentes/FilaDeOutrasPessoas.tsx';
import { FaixasDoCampo } from '../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { baixarPendencias } from '../dados/baixarPendencias.ts';
import { podeCorrigir } from './correcao/tiposCorrigiveis.ts';
import { ApoioDaTela } from '../../casca/componentes/ApoioDaTela.tsx';

export const prancheta = 'T-592' as const;

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';
const AVISO_OFFLINE =
  'flex items-start gap-2.5 border border-status-offline bg-status-offline-soft p-3 text-base leading-5 text-status-offline';
const BOTAO_ENVIAR =
  'flex h-16 w-full items-center justify-center gap-2.5 bg-primary text-lg leading-5.5 font-semibold text-primary-foreground active:scale-[0.98] active:bg-success disabled:opacity-85 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

function AvisoDeEnvio() {
  const { online, envio, sincronizar } = useFazendaNoCampo();
  const enviando = envio.tipo === 'enviando';
  if (!online) {
    return (
      <p role="status" className={AVISO_OFFLINE}>
        <WifiOff aria-hidden="true" size={20} className="shrink-0" />
        Tudo guardado. Enviamos sozinhos quando o sinal voltar.
      </p>
    );
  }
  return (
    <>
      {envio.tipo === 'falhou' ? (
        <p className="flex items-start gap-2 text-base leading-5 text-status-danger">
          <CircleX aria-hidden="true" size={20} className="shrink-0" />O envio falhou. Tenta de novo sozinho; você pode
          tentar agora.
        </p>
      ) : null}
      <button
        type="button"
        disabled={enviando}
        aria-busy={enviando || undefined}
        onClick={() => void sincronizar()}
        className={BOTAO_ENVIAR}
      >
        {enviando ? <LoaderCircle aria-hidden="true" size={24} className="motion-safe:animate-spin" /> : null}
        {!enviando ? <CloudUpload aria-hidden="true" size={24} /> : null}
        {enviando ? 'Enviando…' : 'Enviar agora'}
      </button>
    </>
  );
}

type PropsDoDescarte = { readonly item: ItemDaFila; readonly aoCancelar: () => void; readonly aoConfirmar: () => void };
const BOTAO_DESCARTE = 'min-h-14 flex-1 px-4 text-base font-semibold';
const CANCELAR = cn(BOTAO_DESCARTE, 'border-2 border-foreground bg-card active:bg-secondary', FOCO);
const DESCARTAR = cn(BOTAO_DESCARTE, 'bg-destructive text-destructive-foreground active:opacity-90', FOCO);
const DIALOGO =
  'm-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto border-0 border-t-2 border-foreground bg-card p-0 font-body text-base leading-5 text-foreground shadow-sobreposta backdrop:bg-veu sm:m-auto sm:w-[min(480px,calc(100vw-32px))] sm:border-2';
function DialogoDescartar({ item, aoCancelar, aoConfirmar }: PropsDoDescarte) {
  const ref = useRef<HTMLDialogElement>(null);
  const { campo } = useFazendaNoCampo();
  const { titulo, detalhe } = descricaoDoLancamento(campo.foto, item.lancamento);
  useEffect(() => {
    const dialogo = ref.current;
    if (dialogo === null) return;
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (typeof dialogo.showModal === 'function') dialogo.showModal();
    else dialogo.setAttribute('open', '');
    dialogo.querySelector<HTMLElement>('button')?.focus();
    return () => {
      if (typeof dialogo.close === 'function') dialogo.close();
      (anterior?.isConnected ? anterior : document.getElementById('titulo-tela'))?.focus();
    };
  }, [ref]);
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="titulo-descarte"
      aria-describedby="impacto-descarte"
      onCancel={aoCancelar}
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) aoCancelar();
      }}
      className={DIALOGO}
    >
      <div className="flex flex-col gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6">
        <h2 id="titulo-descarte" className="font-display text-xl leading-6 font-semibold">
          Descartar este lançamento?
        </h2>
        <p>{`${titulo} · ${detalhe}`}</p>
        <p id="impacto-descarte">Sai do aparelho e não será enviado. Não dá para desfazer.</p>
        <div className="flex flex-col-reverse gap-2 min-[380px]:flex-row">
          <button type="button" autoFocus onClick={aoCancelar} className={CANCELAR}>
            Cancelar
          </button>
          <button type="button" onClick={aoConfirmar} className={DESCARTAR}>
            Descartar
          </button>
        </div>
      </div>
    </dialog>
  );
}

function useDescarte() {
  const { perfil, fazendaId } = useFazendaNoCampo();
  const { descartarDoCampo, tentarDeNovoNoCampo } = useCasosDoCampo();
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [anuncio, setAnuncio] = useState('');
  const comando = (id: string) => ({ fazendaId, id, autorId: perfil.usuarioId });
  return {
    confirmar,
    anuncio,
    acoes: ({ lancamento }: ItemDaFila): AcoesDoCartao => ({
      corrigirPara: podeCorrigir(lancamento.tipo) ? `/campo/${fazendaId}/pendencias/${lancamento.id}/corrigir` : null,
      aoTentarDeNovo: () => void tentarDeNovoNoCampo(comando(lancamento.id)),
      aoDescartar: () => {
        setConfirmar(lancamento.id);
      },
    }),
    cancelar: () => {
      setConfirmar(null);
    },
    descartar: () => {
      void descartarDoCampo(comando(confirmar ?? ''));
      setConfirmar(null);
      setAnuncio('Lançamento descartado');
    },
  };
}

function ExportarNoRodape() {
  const { campo, fazendaId } = useFazendaNoCampo();
  const { agora } = useCasosDoCampo();
  return (
    <button
      type="button"
      onClick={() => {
        baixarPendencias({ fazendaId, fila: campo.fila, agora: agora() });
      }}
      className={cn('flex min-h-12 items-center justify-center gap-2 text-base font-semibold text-primary', FOCO)}
    >
      <Download aria-hidden="true" size={20} />
      Exportar pendências (arquivo)
    </button>
  );
}

export function TelaPendencias() {
  const { campo, perfil, fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  const descarte = useDescarte();
  const meus = campo.fila.filter(({ autorId, situacao }) => autorId === perfil.usuarioId && situacao !== 'aceito');
  const deOutros = filaDeOutrasPessoas(campo.fila, perfil.usuarioId);
  const itemParaDescartar = meus.find(({ lancamento }) => lancamento.id === descarte.confirmar);
  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <CabecalhoDeTela
        titulo="Pendências de envio"
        subtitulo="Na ordem em que vão subir"
        aoVoltar={() => {
          void navegar(`/campo/${fazendaId}`);
        }}
        acao={<ApoioDaTela densidade="campo" />}
      />
      <div className="sticky top-15 z-10 bg-background">
        <FaixasDoCampo />
      </div>
      <main id="conteudo" className="flex grow flex-col gap-4 px-4 pt-4 pb-6">
        {meus.length === 0 ? null : <AvisoDeEnvio />}
        {meus.length === 0 ? (
          <EstadoDoCampo icone={Inbox} titulo="Nada para enviar">
            Os lançamentos que você fizer aparecem aqui até o servidor confirmar.
          </EstadoDoCampo>
        ) : (
          <ul aria-label="Lançamentos deste aparelho" className="flex flex-col gap-3">
            {meus.map((item) => (
              <CartaoDaPendencia key={item.lancamento.id} item={item} acoes={descarte.acoes(item)} />
            ))}
          </ul>
        )}
        <FilaDeOutrasPessoas pessoas={deOutros} />
        {meus.length === 0 ? null : <ExportarNoRodape />}
        <p className="sr-only" role="status" aria-live="polite">
          {descarte.anuncio}
        </p>
        {itemParaDescartar === undefined ? null : (
          <DialogoDescartar item={itemParaDescartar} aoCancelar={descarte.cancelar} aoConfirmar={descarte.descartar} />
        )}
      </main>
    </div>
  );
}
