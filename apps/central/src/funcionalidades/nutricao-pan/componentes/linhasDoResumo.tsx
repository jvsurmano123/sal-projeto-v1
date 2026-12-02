import type { ResumoDoPan } from '@central/aplicacao';
import type { TotalDoSuplemento } from '@central/dominio';
import { cn } from '@central/ui';
import type { ReactNode } from 'react';
import { formatarCentavos, formatarDiferenca, formatarInteiro, formatarQuilos, formatarReais } from '../textos.ts';

function Atencao({ children }: { readonly children: string }) {
  return <span className="font-semibold text-status-warning">{children}</span>;
}

function Variacao({ valor, formatar }: { readonly valor: number; readonly formatar: (absoluto: number) => string }) {
  if (valor === 0) return <span className="text-muted-foreground">=</span>;
  return (
    <span className={cn('font-bold', valor > 0 ? 'text-status-warning' : 'text-status-ok')}>
      {formatarDiferenca(valor, formatar)}
    </span>
  );
}

function colunasDeKg(resumo: ResumoDoPan, total: TotalDoSuplemento): ReadonlyArray<ReactNode> {
  if (resumo.calculoAnterior === null) return ['—', formatarQuilos(total.quilos), '—'];
  const anterior = resumo.calculoAnterior.totaisDoAno.find(({ suplemento }) => suplemento === total.suplemento);
  const diferenca = resumo.diferencas.find(({ suplemento }) => suplemento === total.suplemento);
  return [
    formatarQuilos(anterior?.quilos ?? 0),
    formatarQuilos(total.quilos),
    <Variacao key="kg" valor={diferenca?.quilos ?? 0} formatar={formatarQuilos} />,
  ];
}

function colunasDeSacosECusto(resumo: ResumoDoPan, total: TotalDoSuplemento): ReadonlyArray<ReactNode> {
  const diferenca = resumo.diferencas.find(({ suplemento }) => suplemento === total.suplemento)?.custo;
  return [
    typeof total.sacos === 'number' ? formatarInteiro(total.sacos) : <Atencao key="sacos">sem peso do saco</Atencao>,
    typeof total.custo === 'number' ? formatarCentavos(total.custo) : <Atencao key="custo">sem preço</Atencao>,
    typeof diferenca === 'number' ? <Variacao key="diferenca" valor={diferenca} formatar={formatarReais} /> : '—',
  ];
}

export function linhaDoSuplemento(
  resumo: ResumoDoPan,
  total: TotalDoSuplemento,
  nome: string,
): ReadonlyArray<ReactNode> {
  return [nome, ...colunasDeKg(resumo, total), ...colunasDeSacosECusto(resumo, total)];
}

export function linhaDoCusto(resumo: ResumoDoPan): ReadonlyArray<ReactNode> {
  const anterior = resumo.calculoAnterior?.custoDoAno;
  const atual = resumo.totalDoAno.custoConhecido;
  const asterisco = resumo.totalDoAno.temSuplementoSemPreco ? '*' : '';
  return [
    `Custo total no ano${asterisco}`,
    typeof anterior === 'number' ? formatarReais(anterior) : '—',
    <span key="atual" className="font-semibold">
      {formatarReais(atual)}
    </span>,
    '',
    '',
    '',
    typeof anterior === 'number' ? <Variacao valor={atual - anterior} formatar={formatarReais} /> : '—',
  ];
}

function reaisOuTraco(valor: unknown): string {
  return typeof valor === 'number' ? formatarReais(valor) : '—';
}

export function linhaDoCustoPorCabeca(resumo: ResumoDoPan): ReadonlyArray<ReactNode> {
  const anterior = resumo.calculoAnterior?.custoPorCabecaNoAno;
  const atual = resumo.calculo.custoPorCabecaNoAno;
  const asterisco = resumo.totalDoAno.temSuplementoSemPreco ? '*' : '';
  const temOsDois = typeof anterior === 'number' && typeof atual === 'number';
  return [
    `Custo por cabeça${asterisco}`,
    reaisOuTraco(anterior),
    <span key="atual" className="font-semibold">
      {reaisOuTraco(atual)}
    </span>,
    temOsDois ? <Variacao key="variacao" valor={atual - anterior} formatar={formatarReais} /> : '—',
    '',
    '',
    '',
  ];
}
