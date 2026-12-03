import { SeloDeStatus, type ColunaDaTabela } from '@central/ui';
import { Lock } from 'lucide-react';
import { textoDoNumero, textoEmReais } from '../../comum';
import { ouSemBase } from './SemBase.tsx';
import type { CustoDoCliente, TotalDoCusto } from '../tiposDosCustos.ts';

export type VisaoDoCusto = 'capacidade' | 'margem';

const LIMITE_CRITICO = 20;
const LIMITE_ATENCAO = 35;

export function margemDoCliente(cliente: Pick<CustoDoCliente, 'mensalidade' | 'custoDoMes'>) {
  const { mensalidade, custoDoMes } = cliente;
  if (mensalidade === null || custoDoMes === null || mensalidade === 0) return null;
  const valor = mensalidade - custoDoMes;
  return { valor, percentual: Math.round((valor / mensalidade) * 100) };
}

function emReais(valor: number | null) {
  return ouSemBase(valor, textoEmReais);
}

function emMil(valor: number | null): string {
  return valor === null ? 'sem base' : textoEmMil(valor);
}

function SeloDaMargem({ percentual }: { readonly percentual: number }) {
  if (percentual < LIMITE_CRITICO) return <SeloDeStatus estado="danger" />;
  if (percentual < LIMITE_ATENCAO) return <SeloDeStatus estado="warning" />;
  return <SeloDeStatus estado="ok" />;
}

export function SeloSoDiretoria() {
  return <SeloDeStatus estado="conflict" palavra="Mensalidade e margem: só diretoria" icone={Lock} />;
}

function textoEmMil(valor: number): string {
  return `R$ ${textoDoNumero(Math.round(valor / 1000))} mil`;
}

const COLUNAS_BASE: ColunaDaTabela<CustoDoCliente>[] = [
  {
    id: 'cliente',
    titulo: 'Cliente · consultor',
    tipo: 'texto',
    ordenarPor: ({ cliente }) => cliente,
    celula: (c) => (
      <span className="flex flex-col">
        <span className="font-semibold">{c.cliente}</span>
        <span className="text-xs font-normal text-muted-foreground">{c.consultor}</span>
      </span>
    ),
  },
  { id: 'visita', titulo: 'Horas visita', tipo: 'numero', celula: (c) => `${String(c.horasDeVisita)} h` },
  {
    id: 'escritorio',
    titulo: 'Horas escritório',
    tipo: 'numero',
    celula: (c) => ouSemBase(c.horasDeEscritorio, (horas) => `≈ ${String(horas)} h`),
  },
  { id: 'despesas', titulo: 'Despesas', tipo: 'numero', celula: (c) => emReais(c.despesas) },
  {
    id: 'custo',
    titulo: 'Custo do mês',
    tipo: 'numero',
    ordenarPor: (c) => c.custoDoMes ?? -1,
    celula: (c) => <strong>{emReais(c.custoDoMes)}</strong>,
  },
];

const COLUNAS_DA_DIRETORIA: ColunaDaTabela<CustoDoCliente>[] = [
  { id: 'mensalidade', titulo: 'Mensalidade', tipo: 'numero', celula: (c) => emReais(c.mensalidade) },
  {
    id: 'margem',
    titulo: 'Margem',
    tipo: 'numero',
    ordenarPor: (c) => margemDoCliente(c)?.percentual ?? -1,
    celula: (c) => {
      const margem = margemDoCliente(c);
      if (margem === null) return ouSemBase(null);
      const { valor, percentual } = margem;
      return (
        <span className="inline-flex items-center justify-end gap-2">
          <strong>
            {textoEmReais(valor)} · {percentual}%
          </strong>
          <SeloDaMargem percentual={percentual} />
        </span>
      );
    },
  },
];

export function colunasDoCusto(visao: VisaoDoCusto) {
  return visao === 'margem' ? [...COLUNAS_BASE, ...COLUNAS_DA_DIRETORIA] : COLUNAS_BASE;
}

export function totalDoCusto(total: TotalDoCusto, visao: VisaoDoCusto): Readonly<Partial<Record<string, string>>> {
  const base = {
    visita: `${textoDoNumero(total.horasDeVisita)} h`,
    escritorio: total.horasDeEscritorio === null ? 'sem base' : `≈ ${textoDoNumero(total.horasDeEscritorio)} h`,
    despesas: emMil(total.despesas),
    custo: emMil(total.custoDoMes),
  };
  if (visao === 'capacidade') return base;
  const margem = margemDoCliente(total);
  return {
    ...base,
    mensalidade: emMil(total.mensalidade),
    margem: margem === null ? 'sem base' : `≈ ${textoEmMil(margem.valor)} · ${String(margem.percentual)}%`,
  };
}
