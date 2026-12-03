import type { Meta, StoryObj } from '@storybook/react-vite';

import { CabecalhoDeTela } from './CabecalhoDeTela';

function PranchetaDoCabecalho() {
  return (
    <div className="flex w-90 flex-col gap-4 bg-background">
      <CabecalhoDeTela
        titulo="Lançar distribuição"
        subtitulo="Pasto Aroeira 3 · cocho 1 de 2"
        aoVoltar={() => undefined}
        aoAbrirComoFazer={() => undefined}
      />
      <CabecalhoDeTela titulo="Sincronização e pendências" aoVoltar={() => undefined} />
    </div>
  );
}

const meta = {
  title: '03 · Campo/T-511 · Distribuição · lançar · celular/Cabeçalho de tela do campo',
  component: PranchetaDoCabecalho,
} satisfies Meta<typeof PranchetaDoCabecalho>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
