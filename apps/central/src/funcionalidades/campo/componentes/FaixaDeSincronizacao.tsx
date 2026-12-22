import { cn } from '@central/ui';
import { CircleCheck, CircleX, CloudUpload, GitMerge, History, RefreshCw, TriangleAlert, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { EstadoDaFaixa } from './estadoDaFaixa.ts';

export const prancheta = 'T-501' as const;

type Visual = {
  readonly icone: ReactNode;
  readonly titulo: string;
  readonly detalhe: string | null;
  readonly cor: string;
};

function haQuanto(ultimoEnvioEm: string | null, agora: number): string | null {
  if (ultimoEnvioEm === null) return null;
  const minutos = Math.max(0, Math.round((agora - Date.parse(ultimoEnvioEm)) / 60_000));
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${String(minutos)} min`;
  return `há ${String(Math.round(minutos / 60))} h`;
}

function noAparelho(quantidade: number): string {
  return quantidade === 0 ? 'nada para enviar' : `${String(quantidade)} no aparelho`;
}

function icone(Icone: typeof CircleCheck, extra = '') {
  return <Icone aria-hidden="true" size={20} strokeWidth={2} className={cn('shrink-0', extra)} />;
}

const COR_DE_PERIGO = 'bg-status-danger-soft text-status-danger border-status-danger';

export type MomentoDaFaixa = { readonly agora: number; readonly semSinalDesde: number | null };

function horaCurta(instante: number): string {
  return new Date(instante).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function desde(instante: number | null): string | null {
  return instante === null ? null : `desde ${horaCurta(instante)}`;
}

function conflitosParaRevisao(quantidade: number): string {
  return `${String(quantidade)} ${quantidade === 1 ? 'conflito enviado' : 'conflitos enviados'} para revisão`;
}

function visualDaEspera(pendentes: number): Visual {
  return {
    icone: icone(CloudUpload),
    titulo: `${String(pendentes)} ${pendentes === 1 ? 'lançamento' : 'lançamentos'} esperando envio`,
    detalhe: null,
    cor: 'bg-status-info-soft text-status-info border-status-info',
  };
}

const ESTADOS_COM_FOTOS: ReadonlySet<EstadoDaFaixa['tipo']> = new Set(['tudo_enviado', 'sem_sinal', 'esperando_envio']);

function textoDoEnvioFalho(pendentes: number): { readonly titulo: string; readonly detalhe: string } {
  return pendentes === 0
    ? { titulo: 'Roteiro não atualizado', detalhe: 'O último roteiro continua no aparelho' }
    : { titulo: `Envio falhou · ${noAparelho(pendentes)}`, detalhe: 'Tenta de novo sozinho' };
}

function lancamentos(total: number): string {
  return `${String(total)} ${total === 1 ? 'lançamento' : 'lançamentos'}`;
}

function visual(estado: EstadoDaFaixa, { agora, semSinalDesde }: MomentoDaFaixa): Visual {
  switch (estado.tipo) {
    case 'conflito':
      return {
        icone: icone(GitMerge),
        titulo: conflitosParaRevisao(estado.conflitos),
        detalhe: null,
        cor: 'bg-status-conflict-soft text-status-conflict border-status-conflict',
      };
    case 'tudo_enviado':
      return {
        icone: icone(CircleCheck),
        titulo: 'Tudo enviado',
        detalhe: haQuanto(estado.ultimoEnvioEm, agora),
        cor: 'bg-status-ok-soft text-status-ok border-status-ok',
      };
    case 'enviando':
      return {
        icone: icone(RefreshCw, 'motion-safe:animate-spin'),
        titulo: `Enviando ${String(Math.min(estado.total, estado.total - estado.pendentes + 1))} de ${String(estado.total)}…`,
        detalhe: null,
        cor: 'bg-status-syncing-soft text-status-syncing border-status-syncing',
      };
    case 'sem_sinal':
      return {
        icone: icone(WifiOff),
        titulo: `Sem sinal · ${noAparelho(estado.pendentes)}`,
        detalhe: desde(semSinalDesde),
        cor: 'bg-status-offline-soft text-status-offline border-status-offline',
      };
    case 'esperando_envio':
      return visualDaEspera(estado.pendentes);
    case 'envio_falhou':
      return { icone: icone(CircleX), ...textoDoEnvioFalho(estado.pendentes), cor: COR_DE_PERIGO };
    case 'com_problema':
      return {
        icone: icone(CircleX),
        titulo: `${String(estado.problemas)} com problema`,
        detalhe: 'Ver',
        cor: COR_DE_PERIGO,
      };
    case 'muitos_acumulados':
      return {
        icone: icone(TriangleAlert),
        titulo: `${noAparelho(estado.pendentes)}. Conecte para enviar antes de lançar muito mais.`,
        detalhe: null,
        cor: 'bg-status-warning-soft text-status-warning border-status-warning',
      };
    case 'aviso_forte':
      return {
        icone: icone(CloudUpload),
        titulo: `${String(estado.dias)} dias sem enviar · ${lancamentos(estado.pendentes)}`,
        detalhe: 'Leve o celular até o Wi-Fi da sede hoje. Pode continuar lançando.',
        cor: 'bg-destructive text-primary-foreground border-destructive',
      };
  }
}

function detalheDaFaixa(estado: EstadoDaFaixa, detalhe: string | null, fotos: number): string | null {
  if (fotos === 0 || !ESTADOS_COM_FOTOS.has(estado.tipo)) return detalhe;
  const fotosNoWifi = `${String(fotos)} ${fotos === 1 ? 'foto no Wi-Fi' : 'fotos no Wi-Fi'}`;
  return detalhe === null ? fotosNoWifi : `${fotosNoWifi} · ${detalhe}`;
}

export function FaixaDeSincronizacao({
  estado,
  momento,
  para,
  fotos = 0,
}: {
  readonly estado: EstadoDaFaixa;
  readonly momento: MomentoDaFaixa;
  readonly para: string;
  readonly fotos?: number;
}) {
  const { icone, titulo, detalhe, cor } = visual(estado, momento);
  const detalheFinal = detalheDaFaixa(estado, detalhe, fotos);
  const forte = estado.tipo === 'aviso_forte';
  return (
    <Link
      to={para}
      role="status"
      aria-live="polite"
      className={cn(
        'flex shrink-0 gap-2.5 border-b-2 px-3.5 font-body focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground',
        forte ? 'flex-col py-3' : 'min-h-12 items-center py-2',
        cor,
      )}
    >
      <span className="flex items-center gap-2.5">
        {icone}
        <span className="grow text-base leading-4.5 font-semibold">{titulo}</span>
        {!forte && detalheFinal !== null ? (
          <span
            className={cn(
              'shrink-0',
              estado.tipo === 'com_problema' ? 'text-base leading-4.5 font-semibold underline' : 'text-base leading-4',
            )}
          >
            {detalheFinal}
          </span>
        ) : null}
      </span>
      {forte && detalheFinal !== null ? <span className="text-base leading-5">{detalheFinal}</span> : null}
    </Link>
  );
}

export function FaixaDoModoCorrecao({ dia }: { readonly dia: string }) {
  return (
    <div
      role="status"
      className="flex min-h-12 shrink-0 items-center gap-2.5 border-b-2 border-status-warning bg-status-warning-soft px-3.5 py-2 font-body text-status-warning"
    >
      <History aria-hidden="true" size={20} strokeWidth={2} className="shrink-0" />
      <span className="flex flex-col">
        <span className="text-base leading-4.5 font-semibold">Modo correção ligado</span>
        <span className="text-base leading-4.5 text-foreground">Lançando para {dia}</span>
      </span>
    </div>
  );
}
