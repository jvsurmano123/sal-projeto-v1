import { Botao } from '@central/ui';
import { CircleX, GitMerge, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { buscaDoChamado } from '../../reportar-problema';
import type { AvisoDaCentral, NotificacoesDoConsultor } from '../tipos.ts';

type Estilo = { readonly faixa: string; readonly cor: string; readonly palavra: string; readonly Icone: LucideIcon };

function estiloDoAviso(gravidade: AvisoDaCentral['gravidade']): Estilo {
  switch (gravidade) {
    case 'danger':
      return { faixa: 'border-l-status-danger', cor: 'text-status-danger', palavra: 'Crítico', Icone: CircleX };
    case 'conflict':
      return { faixa: 'border-l-status-conflict', cor: 'text-status-conflict', palavra: 'Conflito', Icone: GitMerge };
    case 'warning':
      return { faixa: 'border-l-status-warning', cor: 'text-status-warning', palavra: 'Atenção', Icone: TriangleAlert };
    case 'info':
      return { faixa: 'border-l-status-info', cor: 'text-status-info', palavra: 'Informativo', Icone: Info };
  }
}

function Aviso(props: {
  readonly item: AvisoDaCentral;
  readonly situacao: 'lida' | 'nova';
  readonly aoMarcar: (id: string) => void;
}) {
  const { item } = props;
  const lida = props.situacao === 'lida';
  const { faixa, cor, palavra, Icone } = estiloDoAviso(item.gravidade);
  return (
    <li
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-l-4 px-4 py-3 ${faixa} ${lida ? 'opacity-60' : ''}`}
    >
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
      {item.chamadoId === undefined ? null : (
        <Link
          to={{ search: buscaDoChamado(item.chamadoId) }}
          aria-label={`Ver resposta: ${item.titulo}`}
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Ver resposta
        </Link>
      )}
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
  if (props.avisos.length === 0) {
    return <p className="border border-border bg-card p-4 text-sm text-muted-foreground">Nenhum aviso por aqui.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-border border border-border bg-card">
      {props.avisos.map((item) => (
        <Aviso
          key={item.id}
          item={item}
          situacao={props.lidas.includes(item.id) ? 'lida' : 'nova'}
          aoMarcar={props.aoMarcar}
        />
      ))}
    </ul>
  );
}
