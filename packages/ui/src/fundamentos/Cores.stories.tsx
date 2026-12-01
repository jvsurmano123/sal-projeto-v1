import type { Meta, StoryObj } from '@storybook/react-vite';

type Cor = { readonly token: string; readonly amostra: string; readonly uso: string };

const superficies: readonly Cor[] = [
  { token: '--background', amostra: 'bg-background', uso: 'Fundo da página' },
  { token: '--card', amostra: 'bg-card', uso: 'Cartão, modal, gaveta, campo, menu' },
  { token: '--secondary', amostra: 'bg-secondary', uso: 'Faixas, cabeçalho de tabela, hover' },
  { token: '--sidebar', amostra: 'bg-sidebar', uso: 'Menu lateral do PC' },
];

const marca: readonly Cor[] = [
  { token: '--primary', amostra: 'bg-primary', uso: 'Ação principal, foco, link, na meta' },
  { token: '--success', amostra: 'bg-success', uso: 'Confirmação, hover do primário' },
  { token: '--accent', amostra: 'bg-accent', uso: 'Dourado: avatar, voz, destaque' },
  { token: '--destructive', amostra: 'bg-destructive', uso: 'Perigo, erro, excluir' },
  { token: '--border', amostra: 'bg-border', uso: 'Divisória decorativa' },
  { token: '--input', amostra: 'bg-input', uso: 'Borda de campo, botão secundário, checkbox' },
];

const textoSobreCor = [
  { token: '--primary-foreground', classes: 'bg-primary text-primary-foreground', rotulo: 'Publicar v3' },
  { token: '--accent-foreground', classes: 'bg-accent text-accent-foreground', rotulo: 'Gravar áudio' },
  { token: '--destructive-foreground', classes: 'bg-destructive text-destructive-foreground', rotulo: 'Excluir lote' },
] as const;

function Amostras({ titulo, cores }: { readonly titulo: string; readonly cores: readonly Cor[] }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-titulo-2">{titulo}</h2>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cores.map((cor) => (
          <li key={cor.token} className="flex items-center gap-3 border border-border bg-card p-3">
            <span aria-hidden="true" className={`size-12 shrink-0 border border-border ${cor.amostra}`} />
            <span className="flex flex-col">
              <code className="text-sm font-semibold">{cor.token}</code>
              <span className="text-sm text-muted-foreground">{cor.uso}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TextoSobreCor() {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-titulo-2">Texto sobre a cor</h2>
      <ul className="flex flex-wrap gap-4">
        {textoSobreCor.map((par) => (
          <li key={par.token} className="flex flex-col gap-1">
            <span className={`inline-flex h-10 items-center px-4 text-sm font-medium ${par.classes}`}>
              {par.rotulo}
            </span>
            <code className="text-xs text-muted-foreground">{par.token}</code>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PaginaDeCores() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Cores</h1>
      <Amostras titulo="Superfícies" cores={superficies} />
      <Amostras titulo="Marca, ação e bordas" cores={marca} />
      <TextoSobreCor />
    </div>
  );
}

const meta = {
  title: 'Fundamentos/Cores',
  component: PaginaDeCores,
} satisfies Meta<typeof PaginaDeCores>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
