import { cn } from '@central/ui';
import { GitMerge, Users } from 'lucide-react';
import { Link } from 'react-router';
import type { FilaDeOutraPessoa } from './estadoDaFaixa.ts';

export function nomeDaPessoa(nome: string | null): string {
  return nome ?? 'outra pessoa';
}

export function textoAguardando(quantidade: number, nome: string | null): string {
  const lancamentos = quantidade === 1 ? 'lançamento' : 'lançamentos';
  return `Há ${String(quantidade)} ${lancamentos} de ${nomeDaPessoa(nome)} aguardando envio`;
}

export function quemLancou(nome: string | null): string {
  return nome ?? 'quem lançou';
}

export function textoTravados(quantidade: number, nome: string | null): string {
  const lancamentos = quantidade === 1 ? 'lançamento' : 'lançamentos';
  const verbo = quantidade === 1 ? 'sobe' : 'sobem';
  return `${String(quantidade)} ${lancamentos} de ${nomeDaPessoa(nome)} só ${verbo} quando ${quemLancou(nome)} entrar neste aparelho`;
}

export function textoEmRevisao(quantidade: number, nome: string | null): string {
  const lancamentos = quantidade === 1 ? 'lançamento' : 'lançamentos';
  const foram = quantidade === 1 ? 'foi' : 'foram';
  return `${String(quantidade)} ${lancamentos} de ${nomeDaPessoa(nome)} ${foram} para a revisão do dono ou do consultor`;
}

const FAIXA =
  'flex min-h-12 shrink-0 items-center gap-2.5 border-b-2 px-3.5 py-2 font-body text-base leading-4.5 font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

type TipoDoAviso = 'travados' | 'fila' | 'revisao';

const COR_DO_AVISO: Readonly<Record<TipoDoAviso, string>> = {
  travados: 'border-status-warning bg-status-warning-soft text-status-warning',
  fila: 'border-status-offline bg-status-offline-soft text-status-offline',
  revisao: 'border-status-conflict bg-status-conflict-soft text-status-conflict',
};

function Aviso({ para, texto, tipo }: { readonly para: string; readonly texto: string; readonly tipo: TipoDoAviso }) {
  const Icone = tipo === 'revisao' ? GitMerge : Users;
  return (
    <Link to={para} role="status" aria-live="polite" className={cn(FAIXA, COR_DO_AVISO[tipo])}>
      <Icone aria-hidden="true" size={20} strokeWidth={2} className="shrink-0" />
      <span className="grow">{texto}</span>
    </Link>
  );
}

export function FaixaDeOutrasPessoas({
  pessoas,
  para,
}: {
  readonly pessoas: ReadonlyArray<FilaDeOutraPessoa>;
  readonly para: string;
}) {
  return pessoas.flatMap(({ autorId, nome, aguardando, travados, emRevisao }) => [
    ...(travados > 0
      ? [<Aviso key={`${autorId}-travados`} para={para} texto={textoTravados(travados, nome)} tipo="travados" />]
      : []),
    ...(aguardando > 0
      ? [<Aviso key={`${autorId}-fila`} para={para} texto={textoAguardando(aguardando, nome)} tipo="fila" />]
      : []),
    ...(emRevisao > 0
      ? [<Aviso key={`${autorId}-revisao`} para={para} texto={textoEmRevisao(emRevisao, nome)} tipo="revisao" />]
      : []),
  ]);
}
