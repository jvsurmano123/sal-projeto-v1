import type { Meta, StoryObj } from '@storybook/react-vite';
import { Download, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { Botao, BotaoIcone, type PropsBotaoIcone } from './Botao';

type BotaoSemRotuloCompila = { readonly icone: LucideIcon } extends PropsBotaoIcone ? true : false;
type BotaoComRotuloCompila = { readonly icone: LucideIcon; readonly 'aria-label': string } extends PropsBotaoIcone
  ? true
  : false;

const botaoIconeSemRotuloCompila: BotaoSemRotuloCompila = false;
const botaoIconeComRotuloCompila: BotaoComRotuloCompila = true;

const aoClicar = fn();

const ESTADOS = [
  { estado: 'padrao', titulo: 'Padrão' },
  { estado: 'hover', titulo: 'Hover' },
  { estado: 'foco', titulo: 'Foco (teclado)' },
  { estado: 'desabilitado', titulo: 'Desabilitado' },
  { estado: 'carregando', titulo: 'Carregando' },
] as const;

type Estado = (typeof ESTADOS)[number]['estado'];

type LinhaDaPrancheta = {
  readonly nome: string;
  readonly detalhe?: string;
  readonly desenhar: (estado: Estado) => ReactNode;
};

type BotaoComTexto = {
  readonly variante: 'primario' | 'secundario' | 'perigo';
  readonly texto: string;
  readonly textoCarregando: string;
};

function atributosDoEstado(estado: Estado) {
  if (estado === 'hover' || estado === 'foco') return { 'data-estado': estado };
  if (estado === 'desabilitado') return { disabled: true };
  return {};
}

const desenharBotaoComTexto =
  ({ variante, texto, textoCarregando }: BotaoComTexto) =>
  (estado: Estado) => (
    <Botao
      variante={variante}
      carregando={estado === 'carregando'}
      textoCarregando={textoCarregando}
      {...atributosDoEstado(estado)}
    >
      {texto}
    </Botao>
  );

const LINHAS: ReadonlyArray<LinhaDaPrancheta> = [
  {
    nome: 'Primário',
    desenhar: desenharBotaoComTexto({ variante: 'primario', texto: 'Publicar PAN', textoCarregando: 'Publicando…' }),
  },
  {
    nome: 'Secundário',
    desenhar: desenharBotaoComTexto({ variante: 'secundario', texto: 'Salvar rascunho', textoCarregando: 'Salvando…' }),
  },
  {
    nome: 'Perigo',
    desenhar: desenharBotaoComTexto({ variante: 'perigo', texto: 'Encerrar lote', textoCarregando: 'Encerrando…' }),
  },
  {
    nome: 'Texto / link',
    desenhar: (estado) =>
      estado === 'carregando' ? (
        <span className="flex h-10 items-center text-sm leading-4.5 text-muted-foreground">—</span>
      ) : (
        <Botao variante="texto" {...atributosDoEstado(estado)}>
          Ver detalhe
        </Botao>
      ),
  },
  {
    nome: 'Ícone · 40×40',
    detalhe: 'aria-label obrigatório',
    desenhar: (estado) => (
      <BotaoIcone
        aria-label="Baixar planilha"
        icone={Download}
        carregando={estado === 'carregando'}
        {...atributosDoEstado(estado)}
      />
    ),
  },
];

const GRADE = 'grid grid-cols-[180px_repeat(5,minmax(0,1fr))]';

function PranchetaDeBotoes() {
  return (
    <div className="flex max-w-conteudo flex-col">
      <div
        className={`${GRADE} border-b border-foreground pb-3 text-xs leading-4 font-semibold tracking-[0.08em] text-muted-foreground uppercase`}
      >
        <span>Botão · 40 px</span>
        {ESTADOS.map(({ estado, titulo }) => (
          <span key={estado}>{titulo}</span>
        ))}
      </div>
      {LINHAS.map((linha) => (
        <div key={linha.nome} className={`${GRADE} items-center border-b border-border py-4`}>
          <span className="flex flex-col text-sm leading-4.5 font-medium">
            {linha.nome}
            {linha.detalhe ? (
              <span className="text-xs leading-4 font-normal text-muted-foreground">{linha.detalhe}</span>
            ) : null}
          </span>
          {ESTADOS.map(({ estado }) => (
            <div key={estado} className="flex">
              {linha.desenhar(estado)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const meta = {
  title: '06 · Componentes · Base/Botões',
  component: PranchetaDeBotoes,
  parameters: {
    pseudo: { hover: ['[data-estado="hover"]'], focusVisible: ['[data-estado="foco"]'] },
  },
} satisfies Meta<typeof PranchetaDeBotoes>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };

export const VariantesEm40px: Historia = {
  name: 'DESIGN 4.1 · as cinco variantes têm 40 px e o ícone é 40×40',
  play: async ({ canvasElement }) => {
    const botoes = [...canvasElement.querySelectorAll('button')];
    await expect(botoes).toHaveLength(24);
    for (const botao of botoes) await expect(botao.getBoundingClientRect().height).toBe(40);
    for (const botao of within(canvasElement).getAllByRole('button', { name: 'Baixar planilha' }))
      await expect(botao.getBoundingClientRect().width).toBe(40);
  },
};

export const CarregandoNaoDisparaClique: Historia = {
  name: 'DESIGN 4.1 · carregando mostra o verbo no gerúndio, avisa aria-busy e não dispara o clique',
  render: () => (
    <Botao carregando textoCarregando="Publicando…" onClick={aoClicar}>
      Publicar PAN
    </Botao>
  ),
  play: async ({ canvasElement }) => {
    aoClicar.mockClear();
    const botao = within(canvasElement).getByRole('button', { name: 'Publicando…' });
    await expect(botao).toHaveAttribute('aria-busy', 'true');
    await expect(botao).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(botao);
    await expect(aoClicar).not.toHaveBeenCalled();
  },
};

export const DesabilitadoNaoDisparaClique: Historia = {
  name: 'DESIGN 4.1 · desabilitado não dispara o clique',
  render: () => (
    <Botao variante="perigo" disabled onClick={aoClicar}>
      Encerrar lote
    </Botao>
  ),
  play: async ({ canvasElement }) => {
    aoClicar.mockClear();
    const botao = within(canvasElement).getByRole('button', { name: 'Encerrar lote' });
    await expect(botao).toBeDisabled();
    await userEvent.click(botao);
    await expect(aoClicar).not.toHaveBeenCalled();
  },
};

export const PadraoDisparaCliqueEFocaPeloTeclado: Historia = {
  name: 'D-745 · o botão recebe foco pelo teclado e dispara o clique',
  render: () => <Botao onClick={aoClicar}>Publicar PAN</Botao>,
  play: async ({ canvasElement }) => {
    aoClicar.mockClear();
    const botao = within(canvasElement).getByRole('button', { name: 'Publicar PAN' });
    await userEvent.tab();
    await expect(botao).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(aoClicar).toHaveBeenCalledTimes(1);
    await expect(botao).toHaveAttribute('type', 'button');
  },
};

export const IconeExigeRotulo: Historia = {
  name: 'D-745 · ENG-053 · botão só de ícone exige aria-label no tipo e tem nome acessível',
  render: () => <BotaoIcone aria-label="Baixar planilha" icone={Download} />,
  play: async ({ canvasElement }) => {
    await expect(botaoIconeSemRotuloCompila).toBe(false);
    await expect(botaoIconeComRotuloCompila).toBe(true);
    const botao = within(canvasElement).getByRole('button', { name: 'Baixar planilha' });
    await expect(botao.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  },
};
