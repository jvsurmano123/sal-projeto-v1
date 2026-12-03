import { BotaoIcone } from '@central/ui';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Gaveta(props: {
  readonly titulo: string;
  readonly aoFechar: () => void;
  readonly children: ReactNode;
  readonly rodape?: ReactNode;
  readonly forma?: 'gaveta' | 'modal';
}) {
  const referencia = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { aoFechar } = props;

  useEffect(() => {
    const dialogo = referencia.current;
    if (dialogo === null) return;
    if (typeof dialogo.showModal === 'function') dialogo.showModal();
    else dialogo.setAttribute('open', '');
    return () => {
      if (typeof dialogo.close === 'function') dialogo.close();
    };
  }, []);

  const forma =
    props.forma === 'modal'
      ? 'm-auto max-h-[90dvh] w-[min(560px,100vw-32px)]'
      : 'mt-auto mr-0 mb-0 ml-auto max-h-[90dvh] w-full max-w-none md:mt-0 md:h-dvh md:max-h-none md:w-[460px]';
  return (
    <dialog
      ref={referencia}
      aria-labelledby={id}
      onCancel={(evento) => {
        evento.preventDefault();
        aoFechar();
      }}
      className={`${forma} flex-col bg-card font-body text-foreground shadow-sobreposta backdrop:bg-veu open:flex`}
    >
      <header className="flex items-start justify-between gap-3 border-b border-border p-5">
        <h2 id={id} className="font-display text-titulo-2 font-semibold">
          {props.titulo}
        </h2>
        <BotaoIcone aria-label="Fechar" icone={X} onClick={aoFechar} />
      </header>
      <div className="flex grow flex-col gap-4 overflow-y-auto p-5">{props.children}</div>
      {props.rodape === undefined ? null : (
        <footer className="flex flex-wrap justify-end gap-3 border-t border-border bg-secondary p-4">
          {props.rodape}
        </footer>
      )}
    </dialog>
  );
}
