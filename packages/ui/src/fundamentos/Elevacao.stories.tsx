import type { Meta, StoryObj } from '@storybook/react-vite';

const niveis = [
  { nome: 'Plano', classes: 'border border-border', uso: 'Cartões, tabelas, seções' },
  { nome: 'Flutuante', classes: 'shadow-flutuante', uso: 'Menu, popover, calendário, toast' },
  { nome: 'Sobreposto', classes: 'shadow-sobreposta', uso: 'Modal, gaveta' },
] as const;

function PaginaDeElevacao() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Raio e elevação</h1>
      <p className="max-w-prose text-muted-foreground">
        Cantos retos em tudo (raio 0). A profundidade vem da borda e do espaço em branco.
      </p>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        {niveis.map((nivel) => (
          <li key={nivel.nome} className={`flex flex-col gap-1 rounded-none bg-card p-6 ${nivel.classes}`}>
            <span className="text-titulo-3 font-semibold">{nivel.nome}</span>
            <span className="text-sm text-muted-foreground">{nivel.uso}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const meta = {
  title: 'Fundamentos/Raio e elevação',
  component: PaginaDeElevacao,
} satisfies Meta<typeof PaginaDeElevacao>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
