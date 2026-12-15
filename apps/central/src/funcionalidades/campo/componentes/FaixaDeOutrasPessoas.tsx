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

export function textoEmRevisao(quantidade: number, nome: string | null): string {
  const lancamentos = quantidade === 1 ? 'lançamento' : 'lançamentos';
  const foram = quantidade === 1 ? 'foi' : 'foram';
  return `${String(quantidade)} ${lancamentos} de ${nomeDaPessoa(nome)} ${foram} para a revisão do dono ou do consultor`;
}

const FAIXA =
  'flex min-h-12 shrink-0 items-center gap-2.5 border-b-2 px-3.5 py-2 font-body text-base leading-4.5 font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

type TipoDoAviso = 'fila' | 'revisao';

function Aviso({ para, texto, tipo }: { readonly para: string; readonly texto: string; readonly tipo: TipoDoAviso }) {
  const revisao = tipo === 'revisao';
  const Icone = revisao ? GitMerge : Users;
  return (
    <Link
      to={para}
      role="status"
      aria-live="polite"
      className={cn(
        FAIXA,
        revisao
          ? 'border-status-conflict bg-status-conflict-soft text-status-conflict'
          : 'border-status-offline bg-status-offline-soft text-status-offline',
      )}
    >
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
  return pessoas.flatMap(({ autorId, nome, aguardando, emRevisao }) => [
    ...(aguardando > 0
      ? [<Aviso key={`${autorId}-fila`} para={para} texto={textoAguardando(aguardando, nome)} tipo="fila" />]
      : []),
    ...(emRevisao > 0
      ? [<Aviso key={`${autorId}-revisao`} para={para} texto={textoEmRevisao(emRevisao, nome)} tipo="revisao" />]
      : []),
  ]);
}
