import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { expect, userEvent, within } from 'storybook/test';

import { CampoDeTexto, NumeroComUnidade } from './Campo';

const FOCO = { 'data-estado': 'foco' };

function ColunaDeCampos({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <span className="text-sm leading-4.5 font-semibold text-foreground">{titulo}</span>
      {children}
    </div>
  );
}

function PranchetaDeCampos() {
  return (
    <div className="flex max-w-conteudo flex-col gap-6 font-body">
      <div className="flex items-baseline justify-between border-b border-foreground pb-3">
        <span className="text-xs leading-4 font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          Campos · 40 px · rótulo sempre visível · erro abaixo com aria-describedby
        </span>
        <span className="text-rotulo text-muted-foreground">Linhas: padrão · foco · erro · desabilitado</span>
      </div>
      <div className="grid grid-cols-4 gap-8">
        <ColunaDeCampos titulo="Campo de texto">
          <CampoDeTexto rotulo="Nome do lote" placeholder="Ex.: L-22 Garrotes da seca" />
          <CampoDeTexto rotulo="Nome do lote" defaultValue="L-22 Garrotes da seca" {...FOCO} />
          <CampoDeTexto rotulo="Nome do lote" defaultValue="L-14" erro="Já existe um lote L-14 nesta fazenda." />
          <CampoDeTexto rotulo="Nome do lote" defaultValue="L-07 Vacas paridas" disabled />
        </ColunaDeCampos>
        <ColunaDeCampos titulo="Número com unidade">
          <NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="200" />
          <NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="180" {...FOCO} />
          <NumeroComUnidade
            rotulo="Consumo alvo"
            unidade="g/cab/dia"
            defaultValue="2.000"
            erro="Acima da tolerância (máx. 600 g/cab/dia)."
          />
          <NumeroComUnidade rotulo="UA da categoria" unidade="UA" defaultValue="0,75" estimado />
          <NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="200" disabled />
        </ColunaDeCampos>
      </div>
    </div>
  );
}

const meta = {
  title: '06 · Componentes · Base/Campos',
  component: PranchetaDeCampos,
  parameters: {
    pseudo: { focusVisible: ['[data-estado="foco"]'] },
  },
} satisfies Meta<typeof PranchetaDeCampos>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };

function ConsumoAlvoValidadoNaSaida() {
  const [erro, definirErro] = useState<string>();
  return (
    <NumeroComUnidade
      rotulo="Consumo alvo"
      unidade="g/cab/dia"
      defaultValue="200"
      erro={erro}
      onBlur={(evento) => {
        definirErro(
          Number(evento.currentTarget.value.replace(/\./g, '')) > 600
            ? 'Acima da tolerância (máx. 600 g/cab/dia).'
            : undefined,
        );
      }}
    />
  );
}

export const ErroAnunciadoNaSaida: Historia = {
  name: 'DESIGN 12 · D-745 · o erro aparece na saída do campo e é lido junto com o campo',
  render: () => <ConsumoAlvoValidadoNaSaida />,
  play: async ({ canvasElement }) => {
    const tela = within(canvasElement);
    const campo = tela.getByRole('textbox', { name: 'Consumo alvo' });
    await userEvent.tab();
    await expect(campo).toHaveFocus();
    await expect(campo).toHaveAccessibleDescription('g/cab/dia');
    await userEvent.clear(campo);
    await userEvent.type(campo, '2.000');
    await expect(campo).not.toHaveAttribute('aria-invalid');
    await userEvent.tab();
    await expect(campo).toHaveAttribute('aria-invalid', 'true');
    await expect(campo).toHaveAccessibleDescription('g/cab/dia Acima da tolerância (máx. 600 g/cab/dia).');
  },
};

export const CliqueNaAreaFocaOValor: Historia = {
  name: 'DESIGN 4.1 · clicar na área do número foca o valor e o rótulo continua o nome do campo',
  render: () => <NumeroComUnidade rotulo="UA da categoria" unidade="UA" defaultValue="0,75" estimado />,
  play: async ({ canvasElement }) => {
    const campo = within(canvasElement).getByRole('textbox', { name: 'UA da categoria' });
    const area = campo.parentElement;
    if (!area) throw new Error('área do valor não encontrada');
    await userEvent.click(area);
    await expect(campo).toHaveFocus();
    await expect(campo).toHaveAccessibleDescription('UA Valor estimado');
  },
};
