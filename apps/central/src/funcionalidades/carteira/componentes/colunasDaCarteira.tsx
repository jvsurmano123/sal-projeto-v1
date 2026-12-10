import type { ClienteDaCarteira } from '@central/aplicacao';
import type { AreaDaSaude } from '@central/dominio';
import { SeloDeStatus, type ColunaDaTabela, type EstadoDoSelo } from '@central/ui';
import { Link } from 'react-router';
import { textoDoDia, textoDoNumero } from '../../comum';
import { enderecoDaFazenda, plural } from '../caminhos.ts';

export const AREAS = [
  { id: 'nutricao', rotulo: 'Nutrição' },
  { id: 'pastagem', rotulo: 'Pastagem' },
  { id: 'sanidade', rotulo: 'Sanidade' },
  { id: 'rebanho', rotulo: 'Rebanho' },
  { id: 'rotina', rotulo: 'Rotina' },
] as const;

const SELO_DA_SAUDE: Readonly<Record<ClienteDaCarteira['faixa'], EstadoDoSelo>> = {
  verde: 'ok',
  amarelo: 'warning',
  vermelho: 'danger',
  sem_base: 'estimated',
  em_implantacao: 'estimated',
};

const TEXTO_DA_AREA = { verde: 'OK', amarelo: 'Atenção', vermelho: 'Crítico', sem_base: '—' } as const;

const COR_DA_AREA = {
  verde: 'text-status-ok',
  amarelo: 'text-status-warning',
  vermelho: 'text-status-danger',
  sem_base: 'text-muted-foreground',
} as const;

const ORDEM_DA_AREA = { sem_base: 0, verde: 1, amarelo: 2, vermelho: 3 } as const;

const COR_DA_RENOVACAO = {
  danger: 'text-status-danger',
  warning: 'text-status-warning',
  neutro: 'text-muted-foreground',
} as const;

const MS_POR_DIA = 86_400_000;

export function emRisco(cliente: ClienteDaCarteira): boolean {
  const saudeBaixa = cliente.faixa === 'amarelo' || cliente.faixa === 'vermelho';
  return saudeBaixa && cliente.renovacaoTom !== 'neutro';
}

export function ehArea(valor: string): valor is AreaDaSaude {
  return AREAS.some((area) => area.id === valor);
}

function diasDesde(hoje: string, dia: string): number {
  return Math.round((Date.parse(hoje) - Date.parse(dia)) / MS_POR_DIA);
}

function CelulaDaArea({ cliente, area }: { readonly cliente: ClienteDaCarteira; readonly area: AreaDaSaude }) {
  const estado = cliente.areas[area];
  return <span className={COR_DA_AREA[estado]}>{TEXTO_DA_AREA[estado]}</span>;
}

function ColunaDaSaude(): ColunaDaTabela<ClienteDaCarteira> {
  return {
    id: 'saude',
    titulo: 'Saúde',
    tipo: 'numero',
    ordenarPor: (cliente) => cliente.saude ?? Number.MAX_SAFE_INTEGER,
    celula: (cliente) =>
      cliente.saude === null ? (
        <span className="text-sm text-muted-foreground">
          {cliente.faixa === 'em_implantacao' ? 'sem base ainda' : 'sem nota'}
        </span>
      ) : (
        <span className="flex items-center justify-end gap-2">
          <span className="font-semibold tabular-nums">{cliente.saude}</span>
          <SeloDeStatus estado={SELO_DA_SAUDE[cliente.faixa]} />
        </span>
      ),
  };
}

function ColunaDoCliente(): ColunaDaTabela<ClienteDaCarteira> {
  return {
    id: 'cliente',
    titulo: 'Cliente · fazendas',
    tipo: 'texto',
    ordenarPor: (cliente) => cliente.clienteNome,
    celula: (cliente) => (
      <span className="flex flex-col">
        <Link
          to={enderecoDaFazenda(cliente.fazendaIds[0] ?? '')}
          className="font-semibold text-foreground underline-offset-2 hover:text-primary hover:underline"
        >
          {cliente.clienteNome}
        </Link>
        <span className="text-xs font-normal text-muted-foreground">
          {plural(cliente.fazendas, 'fazenda', 'fazendas')}
          {emRisco(cliente) ? ' · em risco' : ''}
          {cliente.faixa === 'em_implantacao' ? ' · em implantação' : ''}
        </span>
      </span>
    ),
  };
}

function ColunaDaVisita(hoje: string): ColunaDaTabela<ClienteDaCarteira> {
  return {
    id: 'ultimaVisita',
    titulo: 'Última visita',
    tipo: 'texto',
    ordenarPor: (cliente) => cliente.ultimaVisita ?? '',
    celula: (cliente) =>
      cliente.ultimaVisita === null ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <span className="flex flex-col">
          <span>{textoDoDia(cliente.ultimaVisita)}</span>
          <span className="text-xs font-normal text-muted-foreground">
            há {String(diasDesde(hoje, cliente.ultimaVisita))} dias
          </span>
        </span>
      ),
  };
}

function ColunaDaRenovacao(): ColunaDaTabela<ClienteDaCarteira> {
  return {
    id: 'renovacao',
    titulo: 'Renovação',
    tipo: 'texto',
    ordenarPor: (cliente) => cliente.renovacaoDia ?? '',
    celula: (cliente) => (
      <span className="flex flex-col">
        <span>{cliente.renovacaoDia === null ? '—' : textoDoDia(cliente.renovacaoDia)}</span>
        <span className={`text-xs font-normal ${COR_DA_RENOVACAO[cliente.renovacaoTom]}`}>{cliente.renovacaoNota}</span>
      </span>
    ),
  };
}

function ColunaDaArea(area: (typeof AREAS)[number]): ColunaDaTabela<ClienteDaCarteira> {
  return {
    id: area.id,
    titulo: area.rotulo,
    tipo: 'texto',
    ordenarPor: (cliente) => ORDEM_DA_AREA[cliente.areas[area.id]],
    celula: (cliente) => <CelulaDaArea cliente={cliente} area={area.id} />,
  };
}

export function colunasDaCarteira(hoje: string): ReadonlyArray<ColunaDaTabela<ClienteDaCarteira>> {
  return [
    ColunaDoCliente(),
    ColunaDaSaude(),
    ...AREAS.map(ColunaDaArea),
    ColunaDaVisita(hoje),
    ColunaDaRenovacao(),
    {
      id: 'alertas',
      titulo: 'Alertas',
      tipo: 'numero',
      ordenarPor: (cliente) => cliente.alertas,
      celula: (cliente) => textoDoNumero(cliente.alertas),
    },
  ];
}
