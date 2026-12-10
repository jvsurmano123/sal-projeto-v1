import type { ReactNode } from 'react';
import { CalendarClock, CircleX, TriangleAlert } from 'lucide-react';
import { SeloDeStatus } from '@central/ui';
import { textoDoNumero } from '../../comum';
import { SobretituloDeSecao } from './CartaoDeSecao.tsx';
import type { CompraPrevista, SaldoDeEstoque, UrgenciaDoEstoque } from '../tipos.ts';

export function reaisInteiros(valor: number): string {
  return `R$ ${textoDoNumero(valor)}`;
}

const COR_DOS_DIAS: Record<UrgenciaDoEstoque, string> = {
  danger: 'font-semibold text-status-danger',
  warning: 'font-semibold text-status-warning',
  neutro: '',
};

function LinhaDaCompra(props: { readonly compra: CompraPrevista; readonly vePreco: 'sim' | 'nao' }) {
  const { compra } = props;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-3 md:px-5">
      <span className="w-[130px] shrink-0">
        {compra.urgencia === 'neutro' ? (
          <SeloDeStatus estado="offline" palavra={`até ${compra.dataLimite}`} icone={CalendarClock} />
        ) : (
          <SeloDeStatus estado={compra.urgencia} palavra={`até ${compra.dataLimite}`} />
        )}
      </span>
      <span className="min-w-0 grow basis-48 text-[15px] leading-[18px] font-semibold">{compra.insumo}</span>
      <span className="w-[150px] shrink-0 text-sm tabular-nums">{compra.quantidade}</span>
      {props.vePreco === 'sim' ? (
        <span className="w-[120px] shrink-0 text-right text-sm font-semibold tabular-nums">
          {compra.custoEstimado === null ? (
            <span className="font-normal text-muted-foreground">sem preço</span>
          ) : (
            `≈ ${reaisInteiros(compra.custoEstimado)}`
          )}
        </span>
      ) : null}
      <span className="w-[120px] shrink-0 text-right text-[13px] leading-4 text-muted-foreground">
        acaba em {textoDoNumero(compra.diasQueDura)} dias
      </span>
    </li>
  );
}

export function QuadroDasCompras(props: {
  readonly compras: ReadonlyArray<CompraPrevista>;
  readonly projecao: string;
  readonly desembolso: ReactNode;
  readonly vePreco: 'sim' | 'nao';
}) {
  return (
    <section className="flex flex-col border border-border bg-card">
      <header className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-4 pb-2 md:px-5">
        <SobretituloDeSecao>Próximas compras · {props.projecao}</SobretituloDeSecao>
        <p className="text-[13px] leading-4 text-muted-foreground">{props.desembolso}</p>
      </header>
      <ul>
        {props.compras.length === 0 ? (
          <li className="border-t border-border px-4 py-3 text-sm text-muted-foreground md:px-5">
            Sem base para prever compras: falta o consumo planejado dos lotes.
          </li>
        ) : null}
        {props.compras.map((compra) => (
          <LinhaDaCompra key={compra.id} compra={compra} vePreco={props.vePreco} />
        ))}
      </ul>
    </section>
  );
}

const CABECALHO = 'px-3 py-2.5 text-xs leading-4 font-semibold text-muted-foreground';

function Duracao({ saldo }: { readonly saldo: SaldoDeEstoque }) {
  const Icone = saldo.urgencia === 'danger' ? CircleX : TriangleAlert;
  return (
    <span className={`inline-flex items-center justify-end gap-1 ${COR_DOS_DIAS[saldo.urgencia]}`}>
      {saldo.urgencia === 'neutro' ? null : <Icone aria-hidden="true" className="size-3.5 shrink-0" />}
      {saldo.duracaoEmTexto}
    </span>
  );
}

function LinhaDoSaldo(props: { readonly saldo: SaldoDeEstoque; readonly vePreco: 'sim' | 'nao' }) {
  const { saldo } = props;
  return (
    <tr className="h-10 border-t border-border text-sm tabular-nums">
      <th scope="row" className="px-3 text-left font-normal">
        {saldo.insumo} · {saldo.deposito}
      </th>
      <td className="px-3 text-right">{saldo.saldo}</td>
      <td className="hidden px-3 text-right md:table-cell">{saldo.usoPorDia ?? '—'}</td>
      <td className={`px-3 text-right ${saldo.diasRestantes === null ? 'text-muted-foreground' : ''}`}>
        <Duracao saldo={saldo} />
      </td>
      {props.vePreco === 'sim' ? (
        <td className="hidden px-3 text-right md:table-cell">
          {saldo.custoMedio === null ? (
            <span className="text-muted-foreground">sem preço</span>
          ) : (
            `${reaisInteiros(saldo.custoMedio)}/${saldo.unidadeDoCusto}`
          )}
        </td>
      ) : null}
      <td className="hidden px-3 text-muted-foreground md:table-cell">{saldo.ultimaEntrada}</td>
    </tr>
  );
}

export function TabelaDosSaldos(props: {
  readonly saldos: ReadonlyArray<SaldoDeEstoque>;
  readonly vePreco: 'sim' | 'nao';
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table className="w-full border-collapse">
        <caption className="sr-only">Saldos de estoque</caption>
        <thead className="bg-secondary">
          <tr className="h-10">
            <th scope="col" className={`${CABECALHO} text-left`}>
              Insumo · depósito
            </th>
            <th scope="col" className={`${CABECALHO} text-right`}>
              Saldo
            </th>
            <th scope="col" className={`${CABECALHO} hidden text-right md:table-cell`}>
              Uso por dia
            </th>
            <th scope="col" className={`${CABECALHO} text-right`}>
              Dura
            </th>
            {props.vePreco === 'sim' ? (
              <th scope="col" className={`${CABECALHO} hidden text-right md:table-cell`}>
                Custo médio
              </th>
            ) : null}
            <th scope="col" className={`${CABECALHO} hidden text-left md:table-cell`}>
              Última entrada
            </th>
          </tr>
        </thead>
        <tbody>
          {props.saldos.map((saldo) => (
            <LinhaDoSaldo key={saldo.id} saldo={saldo} vePreco={props.vePreco} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
