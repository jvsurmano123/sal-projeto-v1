import type { ItemDaFila } from '@central/aplicacao';
import { cn } from '@central/ui';
import { CircleX, CloudUpload, Download, Inbox, LoaderCircle, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { CartaoDaPendencia, type AcoesDoCartao } from '../componentes/CartaoDaPendencia.tsx';
import { DialogoDescartar, ERRO_AO_DESCARTAR } from '../componentes/DialogoDeDescarte.tsx';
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
  'flex h-16 w-full items-center justify-center gap-2.5 bg-primary text-lg leading-5.5 font-semibold text-primary-foreground active:scale-[0.98] active:bg-success disabled:opacity-85 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

function AvisoDeEnvio() {
  const { online, envio, sincronizar } = useFazendaNoCampo();
  const enviando = envio.tipo === 'enviando';
  if (!online) {
    return (
      <p role="status" className={AVISO_OFFLINE}>
        <WifiOff aria-hidden="true" size={20} className="shrink-0" />
        Tudo guardado. Enviamos sozinhos quando o sinal voltar.
      </p>
    );
  }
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
        disabled={enviando}
        aria-busy={enviando || undefined}
        onClick={() => void sincronizar()}
        className={BOTAO_ENVIAR}
      >
        {enviando ? <LoaderCircle aria-hidden="true" size={24} className="motion-safe:animate-spin" /> : null}
        {!enviando ? <CloudUpload aria-hidden="true" size={24} /> : null}
        {enviando ? 'Enviando…' : 'Enviar agora'}
      </button>
    </>
  );
}

function useDescarte() {
  const { perfil, fazendaId } = useFazendaNoCampo();
  const { descartarDoCampo, tentarDeNovoNoCampo } = useCasosDoCampo();
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [gatilhoAnterior, setGatilhoAnterior] = useState<HTMLElement | null>(null);
  const [descartando, setDescartando] = useState(false);
  const [anuncio, setAnuncio] = useState({ id: 0, texto: '' });
  const comando = (id: string) => ({ fazendaId, id, autorId: perfil.usuarioId });
  const anunciar = (texto: string) => {
    setAnuncio((atual) => ({ id: atual.id + 1, texto }));
  };
  return {
    confirmar,
    gatilhoAnterior,
    descartando,
    anuncio,
    acoes: ({ lancamento }: ItemDaFila): AcoesDoCartao => ({
      corrigirPara: podeCorrigir(lancamento.tipo) ? `/campo/${fazendaId}/pendencias/${lancamento.id}/corrigir` : null,
      aoTentarDeNovo: () => void tentarDeNovoNoCampo(comando(lancamento.id)),
      aoDescartar: () => {
        setGatilhoAnterior(document.activeElement instanceof HTMLElement ? document.activeElement : null);
        setConfirmar(lancamento.id);
      },
    }),
    cancelar: () => {
      if (!descartando) setConfirmar(null);
    },
    descartar: () => {
      if (confirmar === null || descartando) return;
      const id = confirmar;
      setDescartando(true);
      void descartarDoCampo(comando(id)).then((resultado) => {
        setDescartando(false);
        setConfirmar(null);
        anunciar(resultado.ok ? 'Lançamento descartado' : ERRO_AO_DESCARTAR[resultado.erro.codigo]);
      });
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
  const itemParaDescartar = meus.find(({ lancamento }) => lancamento.id === descarte.confirmar);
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
      <FilaDeOutrasPessoas pessoas={deOutros} />
      {meus.length === 0 ? null : <ExportarNoRodape />}
      <p className="sr-only" role="status" aria-live="polite">
        <span key={descarte.anuncio.id}>{descarte.anuncio.texto}</span>
      </p>
      {itemParaDescartar === undefined ? null : (
        <DialogoDescartar
          item={itemParaDescartar}
          gatilhoAnterior={descarte.gatilhoAnterior}
          descartando={descarte.descartando}
          aoCancelar={descarte.cancelar}
          aoConfirmar={descarte.descartar}
        />
      )}
    </TelaDoCampo>
  );
}
