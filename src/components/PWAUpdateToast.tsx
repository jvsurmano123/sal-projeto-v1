import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  aplicarAtualizacao,
  atualizacaoDisponivel,
  ouvirAtualizacao,
  ouvirPedidoDeAviso,
} from '@/lib/atualizacaoPwa';
import { lerSituacaoDaFila } from '@/lib/podeAtualizar';
import {
  aguardarEnvioEmVoo,
  decidirModo,
  registrarDeteccao,
  registrarDispensa,
  registrarForcada,
  type RegistroAtualizacao,
  type SituacaoDaFila,
} from '@/lib/politicaAtualizacao';
import { BUILD_APP } from '@/lib/versaoApp';

/** Disparado quando uma fila termina de enviar (ver App.tsx / outbox). */
const EVENTO_DADOS_SINCRONIZADOS = 'app:data-synced';
/** Enquanto houver pendências, reavalia a cada minuto. */
export const INTERVALO_REAVALIACAO_PENDENCIAS_MS = 60 * 1000;
/** Tempo para o usuário ler o aviso bloqueante antes de recarregar. */
export const ATRASO_AVISO_FORCADO_MS = 2500;

function textoRegistros(n: number): string {
  return n === 1 ? '1 registro' : `${n} registros`;
}

/**
 * Aviso "Nova versão disponível". Fica montado na raiz do app (inclusive na tela de login).
 *
 * Sempre informa que existe versão nova (issue #7). O que muda é a troca:
 *  - sem registros esperando envio: botão "Atualizar";
 *  - com registros esperando (ou fila ilegível): aviso informativo; "Atualizar mesmo assim"
 *    pede confirmação e espera o envio em andamento terminar (os registros ficam no aparelho);
 *  - versão esperando há mais de 7 dias, ou aviso dispensado 3 vezes: aplicada na próxima
 *    abertura, com aviso bloqueante (ver `politicaAtualizacao.ts`).
 * "Agora não" esconde até a próxima abertura; a versão nova continua esperando.
 */
const PWAUpdateToast: React.FC = () => {
  const [disponivel, setDisponivel] = useState(atualizacaoDisponivel);
  const [dispensado, setDispensado] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [leitura, setLeitura] = useState<{ situacao: SituacaoDaFila; agora: number } | null>(null);
  const situacao = leitura?.situacao ?? null;
  const [deteccao, setDeteccao] = useState<{ registro: RegistroAtualizacao; novoNestaSessao: boolean } | null>(() =>
    atualizacaoDisponivel() ? registrarDeteccao(BUILD_APP, Date.now()) : null,
  );
  const [forcadoFalhou, setForcadoFalhou] = useState(false);
  const forcadoIniciado = useRef(false);

  useEffect(
    () =>
      ouvirAtualizacao((d) => {
        setDisponivel(d);
        if (d) setDeteccao((atual) => atual ?? registrarDeteccao(BUILD_APP, Date.now()));
      }),
    [],
  );
  useEffect(() => ouvirPedidoDeAviso(() => setDispensado(false)), []);

  // Mantém a situação da fila atualizada enquanto o aviso existe.
  useEffect(() => {
    if (!disponivel || atualizando) return;
    let ativo = true;
    const reavaliar = () => {
      void lerSituacaoDaFila().then((s) => {
        if (ativo) setLeitura({ situacao: s, agora: Date.now() });
      });
    };
    reavaliar();
    const timer = setInterval(reavaliar, INTERVALO_REAVALIACAO_PENDENCIAS_MS);
    window.addEventListener(EVENTO_DADOS_SINCRONIZADOS, reavaliar);
    return () => {
      ativo = false;
      clearInterval(timer);
      window.removeEventListener(EVENTO_DADOS_SINCRONIZADOS, reavaliar);
    };
  }, [disponivel, atualizando]);

  const modoCalculado =
    disponivel && deteccao && leitura
      ? decidirModo({
          situacao: leitura.situacao,
          registro: deteccao.registro,
          agora: leitura.agora,
          novoNestaSessao: deteccao.novoNestaSessao,
        })
      : null;
  // Se a troca forçada falhar, não deixa o aviso bloqueante preso na tela: volta ao modo manual.
  const modo = modoCalculado === 'forcado' && forcadoFalhou ? 'bloqueado' : modoCalculado;

  /** Espera o envio em andamento terminar e troca a versão. Os itens da fila ficam no IndexedDB. */
  const trocar = useCallback(async () => {
    setAtualizando(true);
    try {
      await aguardarEnvioEmVoo(lerSituacaoDaFila);
      await aplicarAtualizacao();
    } catch {
      setAtualizando(false);
    }
  }, []);

  useEffect(() => {
    if (modo !== 'forcado' || forcadoIniciado.current) return;
    forcadoIniciado.current = true;
    registrarForcada(BUILD_APP, Date.now());
    void (async () => {
      try {
        await aguardarEnvioEmVoo(lerSituacaoDaFila);
        await new Promise((r) => setTimeout(r, ATRASO_AVISO_FORCADO_MS));
        await aplicarAtualizacao();
      } catch {
        setForcadoFalhou(true);
      }
    })();
  }, [modo]);

  if (!modo) return null;

  if (modo === 'forcado') {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="atualizacao-forcada-titulo"
        className="fixed inset-0 z-[10001] flex items-center justify-center bg-background/90 p-4"
      >
        <div className="flex w-full max-w-sm items-center gap-3 rounded-none border border-signal bg-card p-4 text-card-foreground shadow-lg">
          <RefreshCw size={20} className="shrink-0 animate-spin text-signal" aria-hidden="true" />
          <div className="min-w-0">
            <p id="atualizacao-forcada-titulo" className="text-sm font-semibold leading-tight">
              Atualizando para a nova versão
            </p>
            <p className="text-xs text-muted-foreground leading-tight">
              Seus dados continuam aqui. O app reabre em instantes.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (dispensado) return null;

  const pendentes = situacao?.tipo === 'contada' ? situacao.aguardando : null;

  const atualizarLivre = async () => {
    // Pode ter surgido registro novo desde que o aviso apareceu.
    const agora = await lerSituacaoDaFila();
    if (agora.tipo !== 'contada' || agora.aguardando > 0) {
      setLeitura({ situacao: agora, agora: Date.now() });
      toast.warning('Surgiram registros pendentes', {
        description: 'Confirme para atualizar mesmo assim: nada será perdido.',
      });
      return;
    }
    await trocar();
  };

  const dispensar = () => {
    registrarDispensa(BUILD_APP);
    setDispensado(true);
    setConfirmando(false);
  };

  let titulo = 'Nova versão disponível';
  let texto = 'Atualize para receber as correções mais recentes.';
  if (modo === 'bloqueado') {
    texto =
      pendentes === null
        ? 'Não deu para conferir os registros pendentes. Se atualizar, o que está no aparelho é mantido.'
        : `Será aplicada quando ${pendentes === 1 ? 'o registro pendente for enviado' : `os ${pendentes} registros pendentes forem enviados`}.`;
  }
  if (confirmando) {
    titulo = 'Atualizar mesmo assim?';
    texto =
      pendentes === null
        ? 'Os registros que estiverem no aparelho serão mantidos e enviados depois.'
        : `${textoRegistros(pendentes)} ainda não enviado${pendentes === 1 ? '' : 's'} ${pendentes === 1 ? 'será mantido' : 'serão mantidos'} neste aparelho e enviado${pendentes === 1 ? '' : 's'} depois.`;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-1/2 z-[10000] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-none border border-signal bg-card p-3 text-card-foreground shadow-lg md:bottom-6"
    >
      <RefreshCw size={18} className="shrink-0 text-signal" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-tight">{titulo}</p>
        <p className="text-xs text-muted-foreground leading-tight">{texto}</p>
      </div>
      {modo === 'livre' && (
        <Button size="sm" className="shrink-0 rounded-none" onClick={atualizarLivre} disabled={atualizando}>
          {atualizando ? 'Atualizando…' : 'Atualizar'}
        </Button>
      )}
      {modo === 'bloqueado' && !confirmando && (
        <Button
          size="sm"
          variant="outline"
          className="shrink-0 rounded-none"
          onClick={() => setConfirmando(true)}
          disabled={atualizando}
        >
          Atualizar mesmo assim
        </Button>
      )}
      {modo === 'bloqueado' && confirmando && (
        <div className="flex shrink-0 flex-col gap-1">
          <Button size="sm" className="rounded-none" onClick={() => void trocar()} disabled={atualizando}>
            {atualizando ? 'Atualizando…' : 'Confirmar'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-none"
            onClick={() => setConfirmando(false)}
            disabled={atualizando}
          >
            Voltar
          </Button>
        </div>
      )}
      <button
        type="button"
        onClick={dispensar}
        aria-label="Agora não"
        className="shrink-0 p-1 text-muted-foreground hover:text-foreground"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
};

export default PWAUpdateToast;
