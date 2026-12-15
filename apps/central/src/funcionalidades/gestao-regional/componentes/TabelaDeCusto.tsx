import { margemDaMaxima, percentualDaMargemDaMaxima } from '@central/dominio';
import { SeloDeStatus, type ColunaDaTabela } from '@central/ui';
import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { textoDoNumero, textoEmReais } from '../../comum';
import { ouSemBase } from './SemBase.tsx';
import type { CustoDoCliente, TotalDoCusto } from '../tiposDosCustos.ts';

export type VisaoDoCusto = 'horas' | 'capacidade' | 'margem';

const LIMITE_CRITICO = 20;
const LIMITE_ATENCAO = 35;

export const CONTRATO_NAO_CADASTRADO = 'contrato não cadastrado';

export function margemDoCliente(cliente: Pick<CustoDoCliente, 'mensalidade' | 'custoDoMes'>) {
  const valor = margemDaMaxima(cliente.mensalidade, cliente.custoDoMes);
  const percentual = percentualDaMargemDaMaxima(cliente.mensalidade, cliente.custoDoMes);
  if (valor === null || percentual === null) return null;
  return { valor, percentual: Math.round(percentual) };
}

function SemContrato() {
  return <span className="font-normal text-muted-foreground">{CONTRATO_NAO_CADASTRADO}</span>;
}

function comContrato(cliente: CustoDoCliente, conteudo: () => ReactNode): ReactNode {
  return cliente.contrato === 'nao_cadastrado' ? <SemContrato /> : conteudo();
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
  { id: 'despesas', titulo: 'Despesas da Máxima', tipo: 'numero', celula: (c) => emReais(c.despesas) },
  { id: 'repassado', titulo: 'Repassado ao cliente', tipo: 'numero', celula: (c) => emReais(c.repassado) },
];

const COLUNAS_DO_CUSTO: ColunaDaTabela<CustoDoCliente>[] = [
  {
    id: 'custo',
    titulo: 'Custo do mês',
    tipo: 'numero',
    ordenarPor: (c) => c.custoDoMes ?? -1,
    celula: (c) => comContrato(c, () => <strong>{emReais(c.custoDoMes)}</strong>),
  },
];

const COLUNAS_DA_DIRETORIA: ColunaDaTabela<CustoDoCliente>[] = [
  {
    id: 'mensalidade',
    titulo: 'Mensalidade',
    tipo: 'numero',
    celula: (c) => comContrato(c, () => emReais(c.mensalidade)),
  },
  {
    id: 'margem',
    titulo: 'Margem',
    tipo: 'numero',
    ordenarPor: (c) => margemDoCliente(c)?.percentual ?? -1,
    celula: (c) => {
      if (c.contrato === 'nao_cadastrado') return <SemContrato />;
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
  if (visao === 'horas') return COLUNAS_BASE;
  const comCusto = [...COLUNAS_BASE, ...COLUNAS_DO_CUSTO];
  return visao === 'margem' ? [...comCusto, ...COLUNAS_DA_DIRETORIA] : comCusto;
}

export function totalDoCusto(total: TotalDoCusto, visao: VisaoDoCusto): Readonly<Partial<Record<string, string>>> {
  const base = {
    visita: `${textoDoNumero(total.horasDeVisita)} h`,
    escritorio: total.horasDeEscritorio === null ? 'sem base' : `≈ ${textoDoNumero(total.horasDeEscritorio)} h`,
    despesas: emMil(total.despesas),
    repassado: emMil(total.repassado),
  };
  if (visao === 'horas') return base;
  if (visao === 'capacidade') return { ...base, custo: emMil(total.custoDoMes) };
  const margem = margemDoCliente(total);
  return {
    ...base,
    custo: emMil(total.custoDoMes),
    mensalidade: emMil(total.mensalidade),
    margem: margem === null ? 'sem base' : `≈ ${textoEmMil(margem.valor)} · ${String(margem.percentual)}%`,
  };
}
