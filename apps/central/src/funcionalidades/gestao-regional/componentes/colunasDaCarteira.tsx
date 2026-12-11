import { SeloDeStatus, type ColunaDaTabela } from '@central/ui';
import { textoDoDia, textoDoNumero } from '../../comum';
import type { AreaForaDaMeta, ClienteDaRegiao } from '../tipos.ts';

export type FiltroDaCarteira = 'todos' | 'criticos' | 'renovacao' | 'satisfacao_baixa' | 'sem_consultor';

export function filtrarCarteira(clientes: ReadonlyArray<ClienteDaRegiao>, filtro: FiltroDaCarteira) {
  if (filtro === 'criticos') return clientes.filter(({ faixa }) => faixa === 'danger' || faixa === 'warning');
  if (filtro === 'renovacao') return clientes.filter(({ renovacaoTom }) => renovacaoTom !== 'neutro');
  if (filtro === 'satisfacao_baixa') return clientes.filter(({ nps }) => nps !== null && nps < 7);
  if (filtro === 'sem_consultor') return clientes.filter(({ semConsultor }) => semConsultor);
  return clientes;
}

function AreasForaDaMeta({ areas }: { readonly areas: ReadonlyArray<AreaForaDaMeta> }) {
  const grupos = [
    { faixa: 'danger', palavra: 'Crítico', cor: 'text-status-danger' },
    { faixa: 'warning', palavra: 'Atenção', cor: 'text-status-warning' },
  ] as const;
  return (
    <span className="flex flex-wrap gap-x-2 whitespace-normal">
      {grupos.map(({ faixa, palavra, cor }) => {
        const nomes = areas.filter((area) => area.faixa === faixa).map(({ area }) => area);
        if (nomes.length === 0) return null;
        return (
          <span key={faixa}>
            <span className={`font-semibold ${cor}`}>{palavra}:</span> {nomes.join(', ')}
          </span>
        );
      })}
    </span>
  );
}

function SaudeDoCliente({ cliente }: { readonly cliente: ClienteDaRegiao }) {
  if (cliente.faixa === 'sem_base' || cliente.saude === null) {
    return (
      <span className="rounded-[3px] border border-dashed border-status-estimated bg-status-estimated-soft px-1.5 py-0.5 text-xs">
        Sem base ainda
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2">
      <span className="text-lg font-semibold tabular-nums">{cliente.saude}</span>
      <SeloDeStatus estado={cliente.faixa} />
    </span>
  );
}

const TOM = { danger: 'text-status-danger', warning: 'text-status-warning', neutro: 'text-muted-foreground' } as const;

export const colunasDaCarteira: ColunaDaTabela<ClienteDaRegiao>[] = [
  {
    id: 'cliente',
    titulo: 'Cliente',
    tipo: 'texto',
    ordenarPor: ({ nome }) => nome,
    celula: (c) => (
      <span className="flex flex-col">
        <span className="font-semibold">{c.nome}</span>
        <span className="text-xs font-normal text-muted-foreground">
          {c.fazendas} {c.fazendas === 1 ? 'fazenda' : 'fazendas'} · {textoDoNumero(c.cabecas)} cab
        </span>
      </span>
    ),
  },
  {
    id: 'responsavel',
    titulo: 'Responsável',
    tipo: 'texto',
    celula: (c) => (c.semConsultor ? <SeloDeStatus estado="warning" palavra="Sem consultor" /> : c.responsavel),
  },
  {
    id: 'saude',
    titulo: 'Saúde',
    tipo: 'texto',
    ordenarPor: (c) => c.saude ?? -1,
    celula: (c) => <SaudeDoCliente cliente={c} />,
  },
  {
    id: 'fora',
    titulo: 'Áreas fora da meta',
    tipo: 'texto',
    celula: (c) =>
      c.implantacao === '' ? (
        <AreasForaDaMeta areas={c.foraDaMeta} />
      ) : (
        <span className="text-muted-foreground">{c.implantacao}</span>
      ),
  },
  {
    id: 'nps',
    titulo: 'NPS',
    tipo: 'numero',
    celula: (c) => (c.nps === null ? '—' : <span className={c.nps < 7 ? 'text-status-danger' : ''}>{c.nps}</span>),
  },
  {
    id: 'renovacao',
    titulo: 'Renovação',
    tipo: 'texto',
    celula: (c) => (
      <span className="flex flex-col">
        <span className="tabular-nums">{c.renovacaoDia === null ? '—' : textoDoDia(c.renovacaoDia)}</span>
        <span className={`text-xs font-semibold ${TOM[c.renovacaoTom]}`}>{c.renovacaoNota}</span>
      </span>
    ),
  },
];
