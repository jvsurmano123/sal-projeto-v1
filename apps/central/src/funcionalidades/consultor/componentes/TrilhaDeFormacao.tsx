import { Botao } from '@central/ui';
import { Check, Circle, Play } from 'lucide-react';
import type { ModuloDaTrilha } from '../tipos.ts';

const SITUACAO = {
  concluido: { palavra: 'Concluído', cor: 'text-status-ok', Icone: Check },
  andamento: { palavra: 'Em curso', cor: 'text-status-info', Icone: Play },
  novo: { palavra: 'A fazer', cor: 'text-muted-foreground', Icone: Circle },
} as const;

function LinhaDoModulo(props: { readonly modulo: ModuloDaTrilha; readonly aoConcluir: (id: string) => void }) {
  const { modulo } = props;
  const { palavra, cor, Icone } = SITUACAO[modulo.situacao];
  return (
    <li
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 md:flex-nowrap border-t border-border px-5 py-3 ${modulo.situacao === 'andamento' ? 'bg-status-info-soft' : ''}`}
    >
      <span className={`flex w-28 shrink-0 items-center gap-1.5 text-rotulo font-semibold ${cor}`}>
        <Icone aria-hidden size={14} />
        {palavra}
      </span>
      <span className="min-w-0 grow basis-40 text-sm leading-5 font-medium text-foreground">{modulo.titulo}</span>
      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{modulo.minutos} min</span>
      {modulo.situacao === 'concluido' ? null : (
        <Botao
          variante={modulo.situacao === 'andamento' ? 'primario' : 'secundario'}
          aria-label={`Marcar como concluído: ${modulo.titulo}`}
          onClick={() => {
            props.aoConcluir(modulo.id);
          }}
        >
          Marcar como concluído
        </Botao>
      )}
    </li>
  );
}

export function TrilhaDeFormacao(props: {
  readonly titulo: string;
  readonly modulos: ReadonlyArray<ModuloDaTrilha>;
  readonly aoConcluir: (id: string) => void;
}) {
  const feitos = props.modulos.filter(({ situacao }) => situacao === 'concluido').length;
  const total = props.modulos.length;
  return (
    <section className="flex min-w-0 flex-col border border-border bg-card">
      <header className="flex flex-col gap-2 px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-body text-titulo-3 font-semibold">{props.titulo}</h2>
          <p className="text-sm font-semibold tabular-nums">
            <span>
              {feitos} de {total}
            </span>{' '}
            módulos
          </p>
        </div>
        <div className="h-2 bg-secondary" aria-hidden>
          <div className="h-2 bg-primary" style={{ width: `${String(total === 0 ? 0 : (feitos / total) * 100)}%` }} />
        </div>
      </header>
      <ul className="flex flex-col">
        {props.modulos.map((modulo) => (
          <LinhaDoModulo key={modulo.id} modulo={modulo} aoConcluir={props.aoConcluir} />
        ))}
      </ul>
    </section>
  );
}
