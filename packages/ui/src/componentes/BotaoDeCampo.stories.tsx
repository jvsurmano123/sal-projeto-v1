import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { BotaoDeCampo, TEXTO_SALVANDO_NO_APARELHO } from './BotaoDeCampo';

const aoConfirmar = fn();

function Exemplo({ legenda, children }: { readonly legenda: string; readonly children: ReactNode }) {
  return (
    <div className="flex w-90 shrink-0 flex-col gap-1.5">
      {children}
      <span className="text-xs leading-4 text-muted-foreground">{legenda}</span>
    </div>
  );
}

function PranchetaDoBotaoDeCampo() {
  return (
    <div className="flex max-w-conteudo flex-col gap-4">
      <span className="text-xs leading-4 font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Botão grande de campo · 72 px · largura total · estados
      </span>
      <div className="flex flex-wrap gap-4">
        <Exemplo legenda="Padrão">
          <BotaoDeCampo>Confirmar distribuição</BotaoDeCampo>
        </Exemplo>
        <Exemplo legenda="Pressionado (escala 0,98 + verde escuro)">
          <BotaoDeCampo data-estado="pressionado">Confirmar distribuição</BotaoDeCampo>
        </Exemplo>
        <Exemplo legenda="Foco (anel 3 px em --foreground, visível ao sol)">
          <BotaoDeCampo data-estado="foco">Confirmar distribuição</BotaoDeCampo>
        </Exemplo>
        <Exemplo legenda="Desabilitado: texto diz o que falta (não só cinza)">
          <BotaoDeCampo oQueFalta="Informe a quantidade">Confirmar distribuição</BotaoDeCampo>
        </Exemplo>
        <Exemplo legenda="Carregando (nunca espera a rede)">
          <BotaoDeCampo carregando>Confirmar distribuição</BotaoDeCampo>
        </Exemplo>
        <Exemplo legenda="Sucesso (1,5 s, depois volta à lista)">
          <BotaoDeCampo confirmacao="Salvo · 9 sacos">Confirmar distribuição</BotaoDeCampo>
        </Exemplo>
      </div>
    </div>
  );
}

const meta = {
  title: '08 · Componentes · Campo/Grade de módulos e botão grande/Botão grande de campo',
  component: PranchetaDoBotaoDeCampo,
  parameters: {
    pseudo: { active: ['[data-estado="pressionado"]'], focusVisible: ['[data-estado="foco"]'] },
  },
} satisfies Meta<typeof PranchetaDoBotaoDeCampo>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };

export const AlturaDe72pxELarguraTotal: Historia = {
  name: 'DESIGN 4.1 · o botão de campo tem 72 px de altura e ocupa a largura toda',
  render: () => (
    <div className="w-90">
      <BotaoDeCampo>Confirmar distribuição</BotaoDeCampo>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const botao = within(canvasElement).getByRole('button', { name: 'Confirmar distribuição' });
    const caixa = botao.getBoundingClientRect();
    await expect(caixa.height).toBe(72);
    await expect(caixa.width).toBe(botao.parentElement?.getBoundingClientRect().width);
  },
};

export const DesabilitadoDizOQueFalta: Historia = {
  name: 'DESIGN 4.1 · desabilitado é tracejado, diz o que falta e não dispara',
  render: () => (
    <BotaoDeCampo oQueFalta="Informe a quantidade" onClick={aoConfirmar}>
      Confirmar distribuição
    </BotaoDeCampo>
  ),
  play: async ({ canvasElement }) => {
    aoConfirmar.mockClear();
    const botao = within(canvasElement).getByRole('button', { name: 'Informe a quantidade' });
    await expect(botao).toHaveAttribute('aria-disabled', 'true');
    await expect(getComputedStyle(botao).borderStyle).toBe('dashed');
    await userEvent.click(botao);
    await expect(aoConfirmar).not.toHaveBeenCalled();
  },
};

export const CarregandoSalvaNoAparelho: Historia = {
  name: 'D-733 · carregando diz “Salvando no aparelho…” e não dispara de novo',
  render: () => (
    <BotaoDeCampo carregando onClick={aoConfirmar}>
      Confirmar distribuição
    </BotaoDeCampo>
  ),
  play: async ({ canvasElement }) => {
    aoConfirmar.mockClear();
    const botao = within(canvasElement).getByRole('button', { name: TEXTO_SALVANDO_NO_APARELHO });
    await expect(TEXTO_SALVANDO_NO_APARELHO).toBe('Salvando no aparelho…');
    await expect(botao).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(botao);
    await expect(aoConfirmar).not.toHaveBeenCalled();
  },
};

export const PadraoConfirma: Historia = {
  name: 'DESIGN 4.1 · no padrão o toque dispara a ação',
  render: () => <BotaoDeCampo onClick={aoConfirmar}>Confirmar distribuição</BotaoDeCampo>,
  play: async ({ canvasElement }) => {
    aoConfirmar.mockClear();
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Confirmar distribuição' }));
    await expect(aoConfirmar).toHaveBeenCalledTimes(1);
  },
};

export const ConfirmacaoMostraOQueFoiSalvo: Historia = {
  name: 'DESIGN 4.1 · sucesso mostra o que foi salvo',
  render: () => <BotaoDeCampo confirmacao="Salvo · 9 sacos">Confirmar distribuição</BotaoDeCampo>,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Salvo · 9 sacos' })).toBeInTheDocument();
  },
};
