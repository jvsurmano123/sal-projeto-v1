import { cn } from '@central/ui';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { numero } from '../../../componentes/formatos.ts';
import { SeloDaFila } from '../../../componentes/SeloDaFila.tsx';
import { AvisoDoCocho } from './AvisoDoCocho.tsx';
import { sacosPorExtenso } from './numeros.ts';
import type { ItemDaRota } from './useRotaDoRetiro.ts';

const LINK =
  'flex flex-col gap-2 p-4 font-body text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary';

function Detalhes({ item }: { readonly item: ItemDaRota }) {
  const { parada } = item;
  return (
    <span className="flex flex-col text-base leading-5">
      <span>{`Lote ${parada.lote.nome} · ${numero(parada.cabecas)} cab`}</span>
      <span>{parada.suplemento.nome}</span>
    </span>
  );
}

function CartaoFeito({ item, para }: { readonly item: ItemDaRota; readonly para: string }) {
  const { parada, situacao } = item;
  return (
    <Link
      to={para}
      className={cn(LINK, 'border border-border bg-card', situacao === 'recusado' && 'border-2 border-status-danger')}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="text-lg leading-6 font-semibold">{parada.cocho.nome}</span>
        <SeloDaFila situacao={situacao ?? 'aceito'} />
      </span>
      <span className="text-base leading-5">
        {`${sacosPorExtenso(parada.sacosLancados ?? 0)} · ${parada.suplemento.nome}`}
      </span>
    </Link>
  );
}

function CartaoAFazer({ item, para }: { readonly item: ItemDaRota; readonly para: string }) {
  const { instrucao } = item.parada;
  const comPlano = instrucao.tipo === 'sacos';
  return (
    <Link
      to={para}
      className={cn(LINK, 'border-2 bg-card', comPlano ? 'border-foreground' : 'border-dashed border-input')}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="flex flex-col gap-1">
          <span className="text-lg leading-6 font-semibold">{item.parada.cocho.nome}</span>
          <Detalhes item={item} />
        </span>
        {instrucao.tipo === 'sacos' ? (
          <span className="flex shrink-0 flex-col items-end">
            <span className="text-4xl leading-9 font-bold tabular-nums">{numero(instrucao.sacos)}</span>
            <span className="text-base leading-5 font-semibold">sacos</span>
            <span className="text-base leading-5">
              {`${numero(instrucao.quilos)} kg · ${numero(instrucao.dias)} ${instrucao.dias === 1 ? 'dia' : 'dias'}`}
            </span>
          </span>
        ) : (
          <span className="shrink-0 text-base leading-5 font-semibold">
            {instrucao.tipo === 'sem_plano' ? 'sem plano' : 'sem peso do saco'}
          </span>
        )}
      </span>
      {instrucao.tipo === 'sem_plano' ? (
        <AvisoDoCocho>Sem plano para esta categoria. Coloque o que achar certo e lance a quantidade.</AvisoDoCocho>
      ) : null}
      {instrucao.tipo === 'sem_peso_do_saco' ? (
        <AvisoDoCocho>O suplemento não tem o peso do saco cadastrado. Peça ao consultor para cadastrar.</AvisoDoCocho>
      ) : null}
      {comPlano ? (
        <span className="flex items-center justify-end gap-1 border-t border-border pt-2 text-lg font-semibold text-primary">
          Lançar
          <ChevronRight aria-hidden="true" size={20} />
        </span>
      ) : null}
    </Link>
  );
}

export function CartaoDoCocho({ item, para }: { readonly item: ItemDaRota; readonly para: string }) {
  return item.parada.lancamentoId === null ? (
    <CartaoAFazer item={item} para={para} />
  ) : (
    <CartaoFeito item={item} para={para} />
  );
}
