import type { Meta, StoryObj } from '@storybook/react-vite';

const series = [
  { token: '--chart-1', amostra: 'bg-chart-1', nome: 'Série 1 · verde', papel: 'A fazenda, real, oferta' },
  { token: '--chart-2', amostra: 'bg-chart-2', nome: 'Série 2 · dourado', papel: 'Comparação, fora da tolerância' },
  { token: '--chart-3', amostra: 'bg-chart-3', nome: 'Série 3 · ardósia', papel: 'Chuva, água, terceira série' },
  { token: '--chart-4', amostra: 'bg-chart-4', nome: 'Série 4 · ameixa', papel: 'Quarta série' },
  { token: '--chart-5', amostra: 'bg-chart-5', nome: 'Série 5 · terra', papel: 'Quinta série, outros' },
] as const;

function PaginaDeGraficos() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Paleta de gráficos</h1>
      <ul className="flex flex-col gap-3">
        {series.map((serie) => (
          <li key={serie.token} className="flex items-center gap-4 border border-border bg-card p-3">
            <span aria-hidden="true" className={`h-6 w-24 shrink-0 ${serie.amostra}`} />
            <span className="flex flex-col">
              <span className="text-sm font-semibold">{serie.nome}</span>
              <span className="text-sm text-muted-foreground">
                <code>{serie.token}</code> · {serie.papel}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const meta = {
  title: 'Fundamentos/Gráficos',
  component: PaginaDeGraficos,
} satisfies Meta<typeof PaginaDeGraficos>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
