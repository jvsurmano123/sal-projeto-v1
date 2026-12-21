import type { ItemDaFila } from '@central/aplicacao';
import { cn } from '@central/ui';
import { CircleX, CloudUpload, Download, Inbox, LoaderCircle, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { CartaoDaPendencia, type AcoesDoCartao } from '../componentes/CartaoDaPendencia.tsx';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { filaDeOutrasPessoas } from '../componentes/estadoDaFaixa.ts';
import { FilaDeOutrasPessoas } from '../componentes/FilaDeOutrasPessoas.tsx';
import { TelaDoCampo } from '../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { baixarPendencias } from '../dados/baixarPendencias.ts';
import { podeCorrigir } from './correcao/tiposCorrigiveis.ts';

export const prancheta = 'T-592' as const;

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';
const AVISO_OFFLINE =
  'flex items-start gap-2.5 border border-status-offline bg-status-offline-soft p-3 text-base leading-5 text-status-offline';
const BOTAO_ENVIAR =
  'flex h-16 w-full items-center justify-center gap-2.5 bg-primary text-lg leading-5.5 font-semibold text-primary-foreground active:scale-[0.98] active:bg-success aria-disabled:opacity-85 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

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

function AvisoDeEnvio() {
  const { online, envio, sincronizar } = useFazendaNoCampo();
  const enviando = envio.tipo === 'enviando';
  if (!online)
    return (
      <p role="status" className={AVISO_OFFLINE}>
        <WifiOff aria-hidden="true" size={20} className="shrink-0" />
        Tudo guardado. Enviamos sozinhos quando o sinal voltar.
      </p>
    );
  return (
    <>
      {envio.tipo === 'falhou' ? (
        <p className="flex items-start gap-2 text-base leading-5 text-status-danger">
          <CircleX aria-hidden="true" size={20} className="shrink-0" />O envio falhou. Tenta de novo sozinho; você pode
          tentar agora.
        </p>
      ) : null}
      <button
        type="button"
        aria-disabled={enviando}
        aria-busy={enviando}
        onClick={() => {
          if (!enviando) void sincronizar();
        }}
        className={BOTAO_ENVIAR}
      >
        {enviando ? (
          <LoaderCircle aria-hidden="true" size={24} className="motion-safe:animate-spin" />
        ) : (
          <CloudUpload aria-hidden="true" size={24} />
        )}
        {enviando ? 'Enviando…' : 'Enviar agora'}
      </button>
    </>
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
  const { campo, perfil } = useFazendaNoCampo();
  const descarte = useDescarte();
  const meus = campo.fila.filter(({ autorId, situacao }) => autorId === perfil.usuarioId && situacao !== 'aceito');
  const deOutros = filaDeOutrasPessoas(campo.fila, perfil.usuarioId);
  const temNoAparelho = meus.length > 0 || campo.fila.some(({ situacao }) => situacao === 'aguardando_envio');
  return (
    <TelaDoCampo titulo="Pendências de envio" subtitulo="Na ordem em que vão subir">
      {temNoAparelho ? <AvisoDeEnvio /> : null}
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
      <FilaDeOutrasPessoas pessoas={deOutros} />
      {descarte.confirmar === null ? null : (
        <ConfirmarDescarte
          aoCancelar={descarte.cancelar}
          aoConfirmar={() => {
            if (descarte.confirmar !== null) descarte.descartar(descarte.confirmar);
          }}
        />
      )}
    </TelaDoCampo>
  );
}
