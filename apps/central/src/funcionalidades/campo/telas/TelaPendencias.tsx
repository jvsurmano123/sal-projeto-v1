import type { ItemDaFila } from '@central/aplicacao';
import { CabecalhoDeTela, cn } from '@central/ui';
import { CircleX, CloudUpload, Download, Inbox, LoaderCircle, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { CartaoDaPendencia, type AcoesDoCartao } from '../componentes/CartaoDaPendencia.tsx';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { baixarPendencias } from '../dados/baixarPendencias.ts';
import { podeCorrigir } from './correcao/tiposCorrigiveis.ts';

export const prancheta = 'T-592' as const;

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

function ConfirmarDescarte({
  aoCancelar,
  aoConfirmar,
}: {
  readonly aoCancelar: () => void;
  readonly aoConfirmar: () => void;
}) {
  return (
    <div
      role="alertdialog"
      aria-label="Descartar lançamento"
      className="flex flex-col gap-3 border-2 border-destructive bg-card p-4"
    >
      <p className="text-base">O lançamento sai do aparelho e não será enviado. Não tem como desfazer.</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={aoCancelar}
          className={cn('h-12 grow border-2 border-foreground text-base font-semibold', FOCO)}
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={aoConfirmar}
          className={cn('h-12 grow bg-destructive text-base font-semibold text-primary-foreground', FOCO)}
        >
          Descartar
        </button>
      </div>
    </div>
  );
}

function FaixaDoResumo({
  aguardando,
  problemas,
  revisao,
}: {
  readonly aguardando: number;
  readonly problemas: number;
  readonly revisao: number;
}) {
  const comProblema = problemas > 0;
  const comRevisao = revisao > 0;
  return (
    <p
      role="status"
      className={cn(
        'flex min-h-12 items-center gap-2.5 border-b-2 px-4 text-base leading-5 font-semibold',
        comProblema
          ? 'border-status-danger bg-status-danger-soft text-status-danger'
          : 'border-status-offline bg-status-offline-soft text-status-offline',
      )}
    >
      {comProblema ? <CircleX aria-hidden="true" size={20} /> : <CloudUpload aria-hidden="true" size={20} />}
      {comProblema
        ? `${String(aguardando)} aguardando · ${String(problemas)} com problema`
        : `${String(aguardando)} aguardando envio`}
      {comRevisao ? ` · ${String(revisao)} aguardando revisão` : ''}
    </p>
  );
}

function BotaoDeEnviar() {
  const { online, envio, sincronizar } = useFazendaNoCampo();
  const enviando = envio.tipo === 'enviando';
  return (
    <button
      type="button"
      disabled={!online || enviando}
      onClick={() => void sincronizar()}
      className={cn(
        'flex h-16 items-center justify-center gap-2.5 text-lg leading-5.5 font-semibold active:scale-[0.98]',
        FOCO,
        online
          ? 'bg-primary text-primary-foreground active:bg-success disabled:opacity-85'
          : 'border-2 border-dashed border-input bg-secondary text-foreground',
      )}
    >
      {enviando ? <LoaderCircle aria-hidden="true" size={24} className="motion-safe:animate-spin" /> : null}
      {!enviando && online ? <CloudUpload aria-hidden="true" size={24} /> : null}
      {!enviando && !online ? <WifiOff aria-hidden="true" size={24} /> : null}
      {enviando ? 'Enviando…' : online ? 'Enviar agora' : 'Sem sinal: envia sozinho quando conectar'}
    </button>
  );
}

function AvisoDeOutros({ quantidade }: { readonly quantidade: number }) {
  if (quantidade === 0) return null;
  return (
    <div className="flex flex-col gap-1 border-l-3 border-status-warning bg-status-warning-soft p-4">
      <p className="text-base leading-5.5 font-semibold">
        {`Há ${String(quantidade)} ${quantidade === 1 ? 'lançamento de outra pessoa' : 'lançamentos de outra pessoa'} neste aparelho.`}
      </p>
      <p className="text-base leading-5.5">Eles só sobem quando ela entrar de novo neste celular.</p>
    </div>
  );
}

function useDescarte() {
  const { perfil, fazendaId } = useFazendaNoCampo();
  const { descartarDoCampo, tentarDeNovoNoCampo } = useCasosDoCampo();
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const comando = (id: string) => ({ fazendaId, id, autorId: perfil.usuarioId });
  return {
    confirmar,
    acoes: ({ lancamento }: ItemDaFila): AcoesDoCartao => ({
      corrigirPara: podeCorrigir(lancamento.tipo) ? `/campo/${fazendaId}/pendencias/${lancamento.id}/corrigir` : null,
      aoTentarDeNovo: () => void tentarDeNovoNoCampo(comando(lancamento.id)),
      aoDescartar: () => {
        setConfirmar(lancamento.id);
      },
    }),
    cancelar: () => {
      setConfirmar(null);
    },
    descartar: (id: string) => {
      void descartarDoCampo(comando(id));
      setConfirmar(null);
    },
  };
}

function Exportar() {
  const { campo, fazendaId } = useFazendaNoCampo();
  const { agora } = useCasosDoCampo();
  return (
    <button
      type="button"
      aria-label="Exportar pendências"
      onClick={() => {
        baixarPendencias({ fazendaId, fila: campo.fila, agora: agora() });
      }}
      className={cn('flex size-12 shrink-0 items-center justify-center active:bg-secondary', FOCO)}
    >
      <Download aria-hidden="true" size={24} />
    </button>
  );
}

function ExportarNoRodape() {
  const { campo, fazendaId } = useFazendaNoCampo();
  const { agora } = useCasosDoCampo();
  return (
    <button
      type="button"
      onClick={() => {
        baixarPendencias({ fazendaId, fila: campo.fila, agora: agora() });
      }}
      className={cn('flex min-h-12 items-center justify-center gap-2 text-base font-semibold text-primary', FOCO)}
    >
      <Download aria-hidden="true" size={20} />
      Exportar pendências (arquivo)
    </button>
  );
}

export function TelaPendencias() {
  const { campo, perfil, fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  const descarte = useDescarte();
  const meus = campo.fila.filter(({ autorId, situacao }) => autorId === perfil.usuarioId && situacao !== 'aceito');
  const deOutros = campo.fila.filter(
    ({ autorId, situacao }) => autorId !== perfil.usuarioId && situacao === 'aguardando_envio',
  );
  const aguardando = meus.filter(({ situacao }) => situacao === 'aguardando_envio').length;
  const problemas = meus.filter(({ situacao }) => situacao === 'recusado' || situacao === 'rejeitado').length;
  const revisao = meus.filter(({ situacao }) => situacao === 'aguardando_revisao').length;
  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <CabecalhoDeTela
        titulo="Pendências de envio"
        subtitulo="Na ordem em que vão subir"
        aoVoltar={() => {
          void navegar(`/campo/${fazendaId}`);
        }}
        acao={<Exportar />}
      />
      <FaixaDoResumo aguardando={aguardando} problemas={problemas} revisao={revisao} />
      <main id="conteudo" className="flex grow flex-col gap-4 px-4 pt-4 pb-6">
        <BotaoDeEnviar />
        <AvisoDeOutros quantidade={deOutros.length} />
        {meus.length === 0 ? (
          <EstadoDoCampo icone={Inbox} titulo="Nada para enviar">
            Os lançamentos que você fizer aparecem aqui até o servidor confirmar.
          </EstadoDoCampo>
        ) : (
          <ul aria-label="Lançamentos deste aparelho" className="flex flex-col gap-3">
            {meus.map((item) => (
              <CartaoDaPendencia key={item.lancamento.id} item={item} acoes={descarte.acoes(item)} />
            ))}
          </ul>
        )}
        {meus.length === 0 ? null : <ExportarNoRodape />}
        {descarte.confirmar === null ? null : (
          <ConfirmarDescarte
            aoCancelar={descarte.cancelar}
            aoConfirmar={() => {
              if (descarte.confirmar !== null) descarte.descartar(descarte.confirmar);
            }}
          />
        )}
      </main>
    </div>
  );
}
