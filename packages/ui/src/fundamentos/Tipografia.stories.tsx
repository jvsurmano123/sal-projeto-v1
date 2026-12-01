import type { Meta, StoryObj } from '@storybook/react-vite';

function Escala() {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-titulo-2">Escala</h2>
      <p className="text-display font-display font-semibold">Fazenda Santa Rita</p>
      <p className="text-titulo-3 font-semibold">Título 3 · Inter 18 px 600</p>
      <p className="text-base">Corpo · Inter 16 px 400. Newsreader declara, Inter explica.</p>
      <p className="text-sm">Corpo pequeno · Inter 14 px 400, para tabela densa.</p>
      <p className="text-sm font-medium">Rótulo · Inter 14 px 500</p>
      <p className="text-xs text-muted-foreground">Legenda · Inter 12 px 400, mínimo absoluto</p>
      <p className="text-xs font-semibold tracking-widest uppercase">Sobretítulo</p>
    </section>
  );
}

function Numeros() {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-titulo-2">Números</h2>
      <p className="text-3xl font-semibold tabular-nums">
        182 <span className="text-sm font-normal text-muted-foreground">g/cab/dia</span>
      </p>
      <p className="text-3xl font-semibold tabular-nums">
        ≈ 0,94 <span className="text-sm font-normal text-muted-foreground">UA/ha</span>
      </p>
      <p className="text-sm text-muted-foreground">sem pesagem</p>
    </section>
  );
}

function PaginaDeTipografia() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Tipografia</h1>
      <Escala />
      <Numeros />
    </div>
  );
}

const meta = {
  title: 'Fundamentos/Tipografia',
  component: PaginaDeTipografia,
} satisfies Meta<typeof PaginaDeTipografia>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
