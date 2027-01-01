import type { ItemDaFila } from '@central/aplicacao';
import { cn } from '@central/ui';
import { Trash2 } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';

const BOTAO =
  'flex min-h-14 flex-1 items-center justify-center gap-2 px-4 text-base font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';
const DIALOGO =
  'm-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto border-0 border-t-2 border-foreground bg-card p-0 font-body text-base leading-5 text-foreground shadow-sobreposta backdrop:bg-veu sm:m-auto sm:w-[min(480px,calc(100vw-32px))] sm:border-2';
const PAUSA_ENTRE_TOQUES_MS = 500;

function impactoDoDescarte(fotos: number): string {
  if (fotos === 0) return 'Sai do aparelho e não será enviado. Não dá para desfazer.';
  const destino =
    fotos === 1
      ? 'A foto continua guardada aqui, mas também não será enviada.'
      : 'As fotos continuam guardadas aqui, mas também não serão enviadas.';
  return `O lançamento sai do aparelho e não será enviado. ${destino} Não dá para desfazer.`;
}

function ciclarFoco(evento: KeyboardEvent<HTMLDialogElement>) {
  if (evento.key !== 'Tab') return;
  evento.preventDefault();
  const botoes = [...evento.currentTarget.querySelectorAll('button')];
  const atual = botoes.findIndex((botao) => botao === document.activeElement);
  const proximo = evento.shiftKey ? Math.max(atual, 0) - 1 : atual + 1;
  botoes.at(proximo % botoes.length)?.focus();
}

function devolverFoco({ current }: RefObject<HTMLElement | null>) {
  (current?.isConnected === true ? current : document.getElementById('titulo-tela'))?.focus();
}

function useDialogoModal(gatilho: RefObject<HTMLElement | null>, aoDescartar: () => void) {
  const referencia = useRef<HTMLDialogElement>(null);
  const ultimoToque = useRef(0);
  useEffect(() => {
    const dialogo = referencia.current;
    if (dialogo === null) return;
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (typeof dialogo.showModal === 'function') dialogo.showModal();
    else dialogo.setAttribute('open', '');
    dialogo.querySelector('button')?.focus();
    ultimoToque.current = performance.now();
    return () => {
      if (typeof dialogo.close === 'function') dialogo.close();
      document.body.style.overflow = rolagem;
      devolverFoco(gatilho);
    };
  }, [gatilho]);
  const descartarComPausa = ({ timeStamp }: { readonly timeStamp: number }) => {
    if (timeStamp - ultimoToque.current >= PAUSA_ENTRE_TOQUES_MS) aoDescartar();
    ultimoToque.current = timeStamp;
  };
  return { referencia, descartarComPausa };
}

export function DialogoDeDescarte(props: {
  readonly item: ItemDaFila;
  readonly fotos: number;
  readonly gatilho: RefObject<HTMLElement | null>;
  readonly aoCancelar: () => void;
  readonly aoDescartar: () => void;
}) {
  const { item, fotos, gatilho, aoCancelar, aoDescartar } = props;
  const { referencia, descartarComPausa } = useDialogoModal(gatilho, aoDescartar);
  const { campo } = useFazendaNoCampo();
  const { titulo, detalhe } = descricaoDoLancamento(campo.foto, item.lancamento);
  return (
    <dialog
      ref={referencia}
      role="alertdialog"
      aria-labelledby="titulo-descarte"
      aria-describedby="impacto-descarte"
      onCancel={(evento) => {
        evento.preventDefault();
        aoCancelar();
      }}
      onKeyDown={(evento) => {
        if (evento.key === 'Escape') {
          evento.preventDefault();
          aoCancelar();
        } else ciclarFoco(evento);
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) aoCancelar();
      }}
      className={DIALOGO}
    >
      <div className="flex flex-col gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6">
        <h2 id="titulo-descarte" className="font-display text-xl leading-6 font-semibold">
          Descartar este lançamento?
        </h2>
        <p>{`${titulo} · ${detalhe}`}</p>
        <p id="impacto-descarte">{impactoDoDescarte(fotos)}</p>
        <div className="flex flex-col gap-2 min-[380px]:flex-row">
          <button
            type="button"
            onClick={aoCancelar}
            className={cn(BOTAO, 'border-2 border-foreground bg-card active:bg-secondary')}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={descartarComPausa}
            className={cn(BOTAO, 'bg-destructive text-destructive-foreground active:bg-destructive-hover')}
          >
            <Trash2 aria-hidden="true" size={20} />
            Descartar
          </button>
        </div>
      </div>
    </dialog>
  );
}
