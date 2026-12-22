import { GripVertical } from 'lucide-react';
import type { DragEvent } from 'react';

export type Arrasto = {
  readonly aoPegar: (id: string) => void;
  readonly aoSoltar: (sobreId: string) => void;
  readonly aoLargar: () => void;
};

export function AlcaDeArrastar({ id, arrasto }: { readonly id: string; readonly arrasto: Arrasto }) {
  return (
    <span
      aria-hidden="true"
      draggable
      data-alca={id}
      onDragStart={(evento) => {
        evento.dataTransfer.setData('text/plain', id);
        arrasto.aoPegar(id);
      }}
      onDragEnd={arrasto.aoLargar}
      className="hidden shrink-0 cursor-grab p-2 md:inline-flex"
    >
      <GripVertical className="size-4 text-muted-foreground" />
    </span>
  );
}

export function alvoDoArrasto(id: string, arrasto: Arrasto) {
  return {
    onDragOver: (evento: DragEvent) => {
      evento.preventDefault();
    },
    onDrop: (evento: DragEvent) => {
      evento.preventDefault();
      arrasto.aoSoltar(id);
    },
  };
}
