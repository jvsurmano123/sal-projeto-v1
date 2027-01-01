import { cn } from '@central/ui';
import { ChevronRight } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import { numero } from '../../../componentes/formatos.ts';
import { SeloDaFila } from '../../../componentes/SeloDaFila.tsx';
import { AvisoDoCocho, AvisoSemPlano } from './AvisoDoCocho.tsx';
import { sacosPorExtenso } from './numeros.ts';
import { FORA_DOS_NUMEROS } from './textosDoCochoJaLancado.ts';
import { deuProblema, type ItemDaRota } from './useRotaDoRetiro.ts';

const LINK =
  'flex flex-col gap-2.5 bg-card font-body text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary';

function Detalhes({ item }: { readonly item: ItemDaRota }) {
  const { parada } = item;
  return (
    <span className="flex flex-col text-base leading-5">
      <span>{`Lote ${parada.lote.nome} · ${numero(parada.cabecas)} cab`}</span>
      <span>{parada.suplemento.nome}</span>
      {parada.instrucao.tipo === 'sacos' ? (
        <span className="tabular-nums">{`PAN: ${numero(parada.instrucao.gCabDia)} g/cab/dia`}</span>
      ) : null}
    </span>
  );
}

function CartaoFeito({ item, para }: { readonly item: ItemDaRota; readonly para: string }) {
  const { parada, situacao } = item;
  return (
    <Link
      to={para}
      className={cn(
        LINK,
        'min-h-16 flex-row items-center gap-3 px-3.5 py-2.5',
        deuProblema(item) ? 'border-2 border-status-danger' : 'border border-border',
      )}
    >
      <span className="flex min-w-0 grow flex-col">
        <span className="text-base leading-5 font-semibold break-words">{`${parada.cocho.nome} · ${parada.lote.nome}`}</span>
        <span className="text-base leading-5">
          {`${sacosPorExtenso(parada.sacosLancados ?? 0)} · ${parada.suplemento.nome}`}
        </span>
        {item.foraDosNumeros ? <span className="text-base leading-5 text-foreground">{FORA_DOS_NUMEROS}</span> : null}
      </span>
      <span className="shrink-0">
        <SeloDaFila situacao={situacao ?? 'aceito'} />
      </span>
    </Link>
  );
}

function Instrucao({ item }: { readonly item: ItemDaRota }) {
  const { instrucao } = item.parada;
  if (instrucao.tipo !== 'sacos') {
    return (
      <span className="shrink-0 text-right text-base leading-5 font-semibold">
        {instrucao.tipo === 'sem_plano' ? 'sem plano' : 'sem peso do saco'}
      </span>
    );
  }
  return (
    <span className="flex w-23 shrink-0 flex-col items-end">
      <span className="text-[2rem] leading-8.5 font-bold tabular-nums">{numero(instrucao.sacos)}</span>
      <span className="text-base leading-5 font-semibold">{instrucao.sacos === 1 ? 'saco' : 'sacos'}</span>
      <span className="text-base leading-5">
        {`${numero(instrucao.quilos)} kg · ${numero(instrucao.dias)} ${instrucao.dias === 1 ? 'dia' : 'dias'}`}
      </span>
    </span>
  );
}

type PropsDoCartao = {
  readonly item: ItemDaRota;
  readonly para: string;
  readonly destaque?: 'aviso';
};

function CartaoAFazer({ item, para, destaque }: PropsDoCartao) {
  const { instrucao } = item.parada;
  const comPlano = instrucao.tipo === 'sacos';
  return (
    <Link
      to={para}
      className={cn(
        LINK,
        'border-2 p-3.5',
        destaque === 'aviso' ? 'border-status-warning' : 'border-foreground',
        !comPlano && 'border-dashed',
      )}
    >
      <span className="flex items-start gap-3">
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="text-lg leading-5.5 font-semibold">{item.parada.cocho.nome}</span>
          <Detalhes item={item} />
        </span>
        <Instrucao item={item} />
      </span>
      {instrucao.tipo === 'sem_plano' ? <AvisoSemPlano /> : null}
      {instrucao.tipo === 'sem_peso_do_saco' ? (
        <AvisoDoCocho>O suplemento não tem o peso do saco cadastrado. Peça ao consultor para cadastrar.</AvisoDoCocho>
      ) : null}
      {comPlano ? (
        <span className="flex items-center justify-end gap-1 border-t border-border pt-2.5 text-base leading-5 font-semibold text-primary">
          Lançar
          <ChevronRight aria-hidden="true" size={18} strokeWidth={2.5} />
        </span>
      ) : null}
    </Link>
  );
}

export function CartaoDoCocho({ item, para, destaque }: PropsDoCartao) {
  return item.parada.lancamentoId === null ? (
    <CartaoAFazer item={item} para={para} {...(destaque === undefined ? {} : { destaque })} />
  ) : (
    <CartaoFeito item={item} para={para} />
  );
}

const CTA_PROXIMO =
  'flex min-h-14 items-center justify-center gap-2 border-2 border-primary bg-primary px-4 text-center text-xl leading-6 font-semibold text-primary-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-success';
const SECAO_PROXIMO = 'flex flex-col gap-3 border-2 border-t-4 border-foreground border-t-primary bg-card p-4';

export function CartaoProximo({ item, para }: { readonly item: ItemDaRota; readonly para: string }) {
  const { parada } = item;
  const { instrucao } = parada;
  const tituloId = useId();
  return (
    <section aria-labelledby={tituloId} className={SECAO_PROXIMO}>
      <p className="font-body text-base font-semibold tracking-widest uppercase">Próximo</p>
      <h2 id={tituloId} className="font-body text-xl leading-6 font-semibold">
        {parada.cocho.nome}
      </h2>
      <div className="flex items-start gap-3">
        <span className="min-w-0 grow">
          <Detalhes item={item} />
        </span>
        <Instrucao item={item} />
      </div>
      {instrucao.tipo === 'sem_plano' ? <AvisoSemPlano /> : null}
      {instrucao.tipo === 'sem_peso_do_saco' ? (
        <AvisoDoCocho>O suplemento não tem o peso do saco cadastrado. Peça ao consultor para cadastrar.</AvisoDoCocho>
      ) : null}
      <Link to={para} className={CTA_PROXIMO}>
        {instrucao.tipo === 'sacos'
          ? `Lançar ${sacosPorExtenso(instrucao.sacos)} do ${parada.cocho.nome} →`
          : `Abrir ${parada.cocho.nome} →`}
      </Link>
    </section>
  );
}
