import type { Meta, StoryObj } from '@storybook/react-vite';
import { Lock } from 'lucide-react';

import { ESTADOS_DO_SELO, SeloDeStatus } from './SeloDeStatus';

function CatalogoDoSelo() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Selo de status</h1>
      <ul className="flex flex-col">
        {ESTADOS_DO_SELO.map((estado) => (
          <li key={estado} className="flex items-center gap-4 border-t border-border py-3.5 last:border-b">
            <span className="flex w-42 shrink-0">
              <SeloDeStatus estado={estado} />
            </span>
            <code className="text-xs text-muted-foreground">--status-{estado}</code>
          </li>
        ))}
      </ul>
      <section className="flex flex-col gap-3">
        <h2 className="text-titulo-2">Aguardando envio</h2>
        <p className="max-w-prose text-muted-foreground">Lançamento salvo no aparelho usa o estado offline, neutro.</p>
        <span className="flex">
          <SeloDeStatus estado="offline" palavra="Aguardando envio" />
        </span>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-titulo-2">Pasto vedado</h2>
        <p className="max-w-prose text-muted-foreground">O pasto vedado usa o neutro com o cadeado (T-230, D-917).</p>
        <span className="flex">
          <SeloDeStatus estado="offline" palavra="Vedado até 15/04" icone={Lock} />
        </span>
      </section>
    </div>
  );
}

const meta = {
  title: '01 · Design system/03 · Semântica de status',
  component: CatalogoDoSelo,
} satisfies Meta<typeof CatalogoDoSelo>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
