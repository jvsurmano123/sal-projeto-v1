import { BotaoIcone } from '@central/ui';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { Passo } from '../dados/ordemDoRoteiro.ts';

const PASSOS = [
  { passo: 'subir', rotulo: 'Subir', icone: ArrowUp },
  { passo: 'descer', rotulo: 'Descer', icone: ArrowDown },
] as const;

export function idDoBotaoDeOrdem(id: string, passo: Passo): string {
  return `${passo}-${id}`;
}

export function BotoesDeOrdem(props: {
  readonly id: string;
  readonly nome: string;
  readonly podeMover: (id: string, passo: Passo) => boolean;
  readonly aoMover: (id: string, passo: Passo) => void;
}) {
  return (
    <span className="flex shrink-0">
      {PASSOS.map(({ passo, rotulo, icone }) => {
        const pode = props.podeMover(props.id, passo);
        return (
          <BotaoIcone
            key={passo}
            id={idDoBotaoDeOrdem(props.id, passo)}
            icone={icone}
            aria-label={`${rotulo}: ${props.nome}`}
            aria-disabled={!pode}
            className="size-11 border-transparent bg-transparent aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
            onClick={() => {
              if (pode) props.aoMover(props.id, passo);
            }}
          />
        );
      })}
    </span>
  );
}
