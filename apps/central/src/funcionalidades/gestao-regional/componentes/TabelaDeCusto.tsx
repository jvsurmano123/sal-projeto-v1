import { SeloDeStatus, type ColunaDaTabela } from '@central/ui';
import { Lock } from 'lucide-react';
import { textoDoNumero, textoEmReais } from '../../comum';
import type { CustoDoCliente, TotalDoCusto } from '../tiposDosCustos.ts';

export type VisaoDoCusto = 'capacidade' | 'margem';

const LIMITE_CRITICO = 20;
const LIMITE_ATENCAO = 35;

export function margemDoCliente(cliente: Pick<CustoDoCliente, 'mensalidade' | 'custoDoMes'>) {
  const valor = cliente.mensalidade - cliente.custoDoMes;
  return { valor, percentual: Math.round((valor / cliente.mensalidade) * 100) };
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
    celula: (c) => `≈ ${String(c.horasDeEscritorio)} h`,
  },
  { id: 'despesas', titulo: 'Despesas', tipo: 'numero', celula: (c) => textoEmReais(c.despesas) },
  {
    id: 'custo',
    titulo: 'Custo do mês',
    tipo: 'numero',
    ordenarPor: (c) => c.custoDoMes,
    celula: (c) => <strong>{textoEmReais(c.custoDoMes)}</strong>,
  },
];

const COLUNAS_DA_DIRETORIA: ColunaDaTabela<CustoDoCliente>[] = [
  { id: 'mensalidade', titulo: 'Mensalidade', tipo: 'numero', celula: (c) => textoEmReais(c.mensalidade) },
  {
    id: 'margem',
    titulo: 'Margem',
    tipo: 'numero',
    ordenarPor: (c) => margemDoCliente(c).percentual,
    celula: (c) => {
      const { valor, percentual } = margemDoCliente(c);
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
    escritorio: `≈ ${textoDoNumero(total.horasDeEscritorio)} h`,
    despesas: textoEmMil(total.despesas),
    custo: textoEmMil(total.custoDoMes),
  };
  if (visao === 'capacidade') return base;
  const margem = total.mensalidade - total.custoDoMes;
  const percentual = Math.round((margem / total.mensalidade) * 100);
  return {
    ...base,
    mensalidade: textoEmMil(total.mensalidade),
    margem: `≈ ${textoEmMil(margem)} · ${String(percentual)}%`,
  };
}
