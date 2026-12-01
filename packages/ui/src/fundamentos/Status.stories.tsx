import type { Meta, StoryObj } from '@storybook/react-vite';

const estados = [
  { estado: 'ok', palavra: 'Na meta', classes: 'bg-status-ok-soft text-status-ok' },
  { estado: 'warning', palavra: 'Atenção', classes: 'bg-status-warning-soft text-status-warning' },
  { estado: 'danger', palavra: 'Crítico', classes: 'bg-status-danger-soft text-status-danger' },
  { estado: 'info', palavra: 'Informativo', classes: 'bg-status-info-soft text-status-info' },
  {
    estado: 'estimated',
    palavra: '≈ Estimado',
    classes: 'border border-dashed border-status-estimated bg-status-estimated-soft text-status-estimated',
  },
  { estado: 'offline', palavra: 'Offline', classes: 'bg-status-offline-soft text-status-offline' },
  { estado: 'conflict', palavra: 'Conflito', classes: 'bg-status-conflict-soft text-status-conflict' },
  { estado: 'syncing', palavra: 'Sincronizando…', classes: 'bg-status-syncing-soft text-status-syncing' },
] as const;

function PaginaDeStatus() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Status</h1>
      <p className="max-w-prose text-muted-foreground">
        Cada estado tem uma cor, um ícone e uma palavra. O selo usa o fundo suave com o texto forte.
      </p>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {estados.map((item) => (
          <li key={item.estado} className="flex flex-col items-start gap-2 border border-border bg-card p-4">
            <span className={`rounded-[3px] px-2.5 py-1 text-xs font-semibold ${item.classes}`}>{item.palavra}</span>
            <code className="text-xs text-muted-foreground">
              --status-{item.estado} · --status-{item.estado}-soft
            </code>
          </li>
        ))}
      </ul>
    </div>
  );
}

const meta = {
  title: 'Fundamentos/Status',
  component: PaginaDeStatus,
} satisfies Meta<typeof PaginaDeStatus>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
