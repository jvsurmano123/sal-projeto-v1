import { Botao } from '@central/ui';
import { CircleX, GitMerge, Info, TriangleAlert } from 'lucide-react';
import type { AvisoDaCentral, NotificacoesDoConsultor } from '../tipos.ts';

const ESTILO = {
  danger: { faixa: 'border-l-status-danger', cor: 'text-status-danger', palavra: 'Crítico', Icone: CircleX },
  conflict: { faixa: 'border-l-status-conflict', cor: 'text-status-conflict', palavra: 'Conflito', Icone: GitMerge },
  warning: { faixa: 'border-l-status-warning', cor: 'text-status-warning', palavra: 'Atenção', Icone: TriangleAlert },
  info: { faixa: 'border-l-status-info', cor: 'text-status-info', palavra: 'Informativo', Icone: Info },
} as const;

function Aviso(props: {
  readonly item: AvisoDaCentral;
  readonly lida: boolean;
  readonly aoMarcar: (id: string) => void;
}) {
  const { item, lida } = props;
  const { faixa, cor, palavra, Icone } = ESTILO[item.gravidade];
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-l-4 px-4 py-3 ${faixa} ${lida ? 'opacity-60' : ''}`}>
      <div className="flex min-w-0 grow basis-60 flex-col gap-0.5">
        <span className="flex items-center gap-2 text-base leading-5 font-semibold text-foreground">
          <Icone aria-hidden size={16} className={`shrink-0 ${cor}`} />
          <span className="sr-only">{palavra}: </span>
          {item.titulo}
        </span>
        <span className="text-sm leading-[18px] text-muted-foreground">
          {item.texto} · {item.quando}
        </span>
      </div>
      {lida ? (
        <span className="text-sm text-muted-foreground">Lida</span>
      ) : (
        <Botao
          variante="texto"
          aria-label={`Marcar como lida: ${item.titulo}`}
          onClick={() => {
            props.aoMarcar(item.id);
          }}
        >
          Marcar como lida
        </Botao>
      )}
    </li>
  );
}

export function ListaDeAvisos(props: {
  readonly avisos: NotificacoesDoConsultor['avisos'];
  readonly lidas: ReadonlyArray<string>;
  readonly aoMarcar: (id: string) => void;
}) {
  return (
    <ul className="flex flex-col divide-y divide-border border border-border bg-card">
      {props.avisos.map((item) => (
        <Aviso key={item.id} item={item} lida={props.lidas.includes(item.id)} aoMarcar={props.aoMarcar} />
      ))}
    </ul>
  );
}
