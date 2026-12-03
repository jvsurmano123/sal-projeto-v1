import type { Meta, StoryObj } from '@storybook/react-vite';

import { RodapeDoFormulario } from './RodapeDoFormulario';

const nada = () => undefined;

function PranchetaDoRodape() {
  return (
    <div className="flex w-90 flex-col gap-4 bg-background">
      <RodapeDoFormulario rotulo="Salvar · 7 sacos" aoSalvar={nada} aoFalar={nada} />
      <RodapeDoFormulario rotulo="Salvar · 7 sacos" aoSalvar={nada} aoFalar={nada} oQueFalta="Informe a quantidade" />
      <RodapeDoFormulario rotulo="Salvar · 7 sacos" aoSalvar={nada} aoFalar={nada} carregando />
      <RodapeDoFormulario rotulo="Salvar · 7 sacos" aoSalvar={nada} aoFalar={nada} confirmacao="Salvo · 7 sacos" />
    </div>
  );
}

const meta = {
  title: '03 · Campo/T-511 · Distribuição · lançar · celular/Rodapé · voz + salvar',
  component: PranchetaDoRodape,
} satisfies Meta<typeof PranchetaDoRodape>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
