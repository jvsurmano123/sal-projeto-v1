import type { ErroDeDescartar, ItemDaFila } from '@central/aplicacao';
import { cn } from '@central/ui';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';
const BOTAO_DESCARTE = 'min-h-14 flex-1 px-4 text-base font-semibold';
const CANCELAR = cn(BOTAO_DESCARTE, 'border-2 border-foreground bg-card active:bg-secondary', FOCO);
const DESCARTAR = cn(BOTAO_DESCARTE, 'bg-destructive text-destructive-foreground active:opacity-90', FOCO);
const DIALOGO =
  'm-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto border-0 border-t-2 border-foreground bg-card p-0 font-body text-base leading-5 text-foreground shadow-sobreposta backdrop:bg-veu sm:m-auto sm:w-[min(480px,calc(100vw-32px))] sm:border-2';

export const ERRO_AO_DESCARTAR: Readonly<Record<ErroDeDescartar['codigo'], string>> = {
  nao_encontrado: 'Esse lançamento já não está no aparelho.',
  de_outra_pessoa: 'Só quem fez o lançamento pode descartar.',
  so_o_que_foi_recusado: 'Só dá para descartar um lançamento recusado.',
};

type PropsDoDescarte = {
  readonly item: ItemDaFila;
  readonly gatilhoAnterior: HTMLElement | null;
  readonly descartando: boolean;
  readonly aoCancelar: () => void;
  readonly aoConfirmar: () => void;
};

function aoTeclarNoDescarte(evento: KeyboardEvent<HTMLDialogElement>, aoCancelar: (() => void) | null) {
  if (evento.key === 'Escape') {
    evento.preventDefault();
    aoCancelar?.();
    return;
  }
  if (evento.key !== 'Tab') return;
  const botoes = Array.from(evento.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
  if (botoes.length === 0) return;
  const ativo = document.activeElement;
  const atual = ativo instanceof HTMLButtonElement ? botoes.indexOf(ativo) : -1;
  const base = atual === -1 ? (evento.shiftKey ? 0 : -1) : atual;
  const proximo = (base + (evento.shiftKey ? -1 : 1) + botoes.length) % botoes.length;
  evento.preventDefault();
  botoes[proximo]?.focus();
}

function useDialogoDescartar(gatilhoAnterior: HTMLElement | null) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (dialogo === null) return;
    const anterior = gatilhoAnterior ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const rolagemAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (typeof dialogo.showModal === 'function') dialogo.showModal();
    else dialogo.setAttribute('open', '');
    dialogo.querySelector<HTMLElement>('button')?.focus();
    return () => {
      if (typeof dialogo.close === 'function') dialogo.close();
      document.body.style.overflow = rolagemAnterior;
      const gatilho = anterior?.isConnected ? anterior : null;
      const confirmou = dialogo.dataset['confirmou'] === 'true';
      (confirmou
        ? document.getElementById('titulo-tela')
        : (gatilho ?? document.getElementById('titulo-tela'))
      )?.focus();
    };
  }, [dialogoRef, gatilhoAnterior]);
  return dialogoRef;
}

export function DialogoDescartar({ item, gatilhoAnterior, descartando, aoCancelar, aoConfirmar }: PropsDoDescarte) {
  const dialogoRef = useDialogoDescartar(gatilhoAnterior);
  const { campo } = useFazendaNoCampo();
  const { titulo, detalhe } = descricaoDoLancamento(campo.foto, item.lancamento);
  return (
    <dialog
      ref={dialogoRef}
      role="alertdialog"
      aria-labelledby="titulo-descarte"
      aria-describedby="impacto-descarte"
      onCancel={(evento) => {
        evento.preventDefault();
        if (!descartando) aoCancelar();
      }}
      onKeyDown={(evento) => {
        aoTeclarNoDescarte(evento, descartando ? null : aoCancelar);
      }}
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !descartando) aoCancelar();
      }}
      className={DIALOGO}
    >
      <div className="flex flex-col gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6">
        <h2 id="titulo-descarte" className="font-display text-xl leading-6 font-semibold">
          Descartar este lançamento?
        </h2>
        <p>{`${titulo} · ${detalhe}`}</p>
        <p id="impacto-descarte">Sai do aparelho e não será enviado. Não dá para desfazer.</p>
        <div className="flex flex-col gap-2 min-[380px]:flex-row">
          <button type="button" autoFocus disabled={descartando} onClick={aoCancelar} className={CANCELAR}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={descartando}
            onClick={() => {
              if (dialogoRef.current !== null) dialogoRef.current.dataset['confirmou'] = 'true';
              aoConfirmar();
            }}
            className={DESCARTAR}
          >
            Descartar
          </button>
        </div>
      </div>
    </dialog>
  );
}
