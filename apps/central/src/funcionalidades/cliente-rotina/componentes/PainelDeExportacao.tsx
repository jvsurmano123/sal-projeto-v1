import { cn } from '@central/ui';
import { Download, FileText, LoaderCircle, Table } from 'lucide-react';
import { useState } from 'react';

const CELULA = 'flex h-10 items-center gap-2 px-3.5 text-sm font-medium text-foreground border-l border-border';

type Saida = 'auditoria' | 'desvios' | 'planilha';

const SAIDAS: ReadonlyArray<Saida> = ['auditoria', 'desvios', 'planilha'];

const ROTULOS: Readonly<Record<Saida, string>> = {
  auditoria: 'Auditoria (PDF)',
  desvios: 'Desvios (PDF)',
  planilha: 'Planilha (XLSX)',
};

function Icone({ saida, estado }: { readonly saida: Saida; readonly estado: 'gerando' | 'parado' }) {
  if (estado === 'gerando') return <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />;
  if (saida === 'planilha') return <Table aria-hidden="true" className="size-4" />;
  return saida === 'auditoria' ? (
    <Download aria-hidden="true" className="size-4" />
  ) : (
    <FileText aria-hidden="true" className="size-4" />
  );
}

export function PainelDeExportacao(props: {
  readonly vazio: 'sim' | 'nao';
  readonly aoExportar: (saida: Saida) => Promise<void>;
}) {
  const [gerando, setGerando] = useState<Saida | null>(null);
  const bloqueado = props.vazio === 'sim' || gerando !== null;
  return (
    <div role="group" aria-label="Exportar" className="flex flex-wrap items-center border border-input bg-card">
      <span className="flex h-10 items-center px-3.5 text-sm font-semibold text-foreground">Exportar</span>
      {SAIDAS.map((saida) => (
        <button
          key={saida}
          type="button"
          disabled={bloqueado}
          title={props.vazio === 'sim' ? 'Nada para exportar no período' : undefined}
          aria-busy={gerando === saida}
          onClick={() => {
            setGerando(saida);
            void props
              .aoExportar(saida)
              .catch(() => undefined)
              .finally(() => {
                setGerando(null);
              });
          }}
          className={cn(CELULA, 'cursor-pointer hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50')}
        >
          <Icone saida={saida} estado={gerando === saida ? 'gerando' : 'parado'} />
          {ROTULOS[saida]}
        </button>
      ))}
    </div>
  );
}
