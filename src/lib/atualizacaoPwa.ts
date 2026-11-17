/**
 * Atualização do PWA (registerType 'prompt').
 *
 * Quando o service worker novo fica em espera (`onNeedRefresh`), o app mostra
 * UM toast "Nova versão disponível" com a ação "Atualizar" — mas só quando não
 * há registros pendentes de envio (`podeAtualizar()`). Enquanto houver, o toast
 * não aparece; a condição é reavaliada quando a fila sincroniza
 * (evento `app:data-synced`) e periodicamente (1 min).
 *
 * O clique reavalia as pendências (podem ter surgido depois do toast) e, se
 * estiver tudo enviado, chama `updateSW(true)`: manda SKIP_WAITING ao SW novo,
 * que assume e recarrega a página.
 */
import { toast } from 'sonner';
import { podeAtualizar as podeAtualizarPadrao } from './podeAtualizar';

/** Evento disparado pelo app quando a fila offline foi enviada. */
export const EVENTO_DADOS_SINCRONIZADOS = 'app:data-synced';

/** Intervalo para reavaliar as pendências enquanto há versão nova esperando. */
export const INTERVALO_REAVALIACAO_MS = 60 * 1000;

/** Intervalo para perguntar ao servidor se saiu versão nova do SW. */
export const INTERVALO_VERIFICACAO_UPDATE_MS = 60 * 60 * 1000;

/** id fixo do toast: o sonner substitui em vez de empilhar. */
const ID_TOAST_ATUALIZACAO = 'pwa-nova-versao';

export interface OpcoesAtualizacaoPwa {
  /** Função devolvida por `registerSW` (virtual:pwa-register). */
  updateSW: (recarregar?: boolean) => Promise<void>;
  /** Permite trocar a regra nos testes. Padrão: `podeAtualizar()` de src/lib/podeAtualizar.ts. */
  podeAtualizar?: () => Promise<boolean>;
  intervaloReavaliacaoMs?: number;
}

export interface ControleAtualizacaoPwa {
  /** Chamar no `onNeedRefresh`: há um SW novo esperando. */
  novaVersaoDisponivel: () => void;
  /** Ação do botão "Atualizar". */
  aplicarAtualizacao: () => Promise<void>;
  /** Remove listeners e timers (testes / HMR). */
  encerrar: () => void;
}

export function criarControleAtualizacaoPwa(opcoes: OpcoesAtualizacaoPwa): ControleAtualizacaoPwa {
  const podeAtualizar = opcoes.podeAtualizar ?? podeAtualizarPadrao;
  const intervalo = opcoes.intervaloReavaliacaoMs ?? INTERVALO_REAVALIACAO_MS;

  let versaoEsperando = false;
  let toastVisivel = false;
  let avaliando = false;
  let atualizando = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const pararReavaliacao = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const iniciarReavaliacao = () => {
    if (timer === null) timer = setInterval(() => void reavaliar(), intervalo);
  };

  const mostrarToast = () => {
    toastVisivel = true;
    pararReavaliacao();
    toast('Nova versão disponível', {
      id: ID_TOAST_ATUALIZACAO,
      description: 'Atualize para receber as melhorias mais recentes.',
      duration: Infinity,
      action: {
        label: 'Atualizar',
        onClick: () => void aplicarAtualizacao(),
      },
    });
  };

  async function reavaliar(): Promise<void> {
    if (!versaoEsperando || toastVisivel || avaliando || atualizando) return;
    avaliando = true;
    try {
      if (await podeAtualizar()) mostrarToast();
      else iniciarReavaliacao();
    } finally {
      avaliando = false;
    }
  }

  async function aplicarAtualizacao(): Promise<void> {
    if (atualizando) return;
    if (!(await podeAtualizar())) {
      // Surgiram pendências depois do toast: avisa e volta a esperar a fila esvaziar.
      toastVisivel = false;
      toast.dismiss(ID_TOAST_ATUALIZACAO);
      toast.warning('Envie os registros pendentes antes de atualizar', {
        description: 'A atualização aparece de novo quando tudo for enviado.',
      });
      iniciarReavaliacao();
      return;
    }
    atualizando = true;
    pararReavaliacao();
    try {
      await opcoes.updateSW(true);
    } catch {
      atualizando = false;
    }
  }

  const aoSincronizar = () => void reavaliar();
  window.addEventListener(EVENTO_DADOS_SINCRONIZADOS, aoSincronizar);

  return {
    novaVersaoDisponivel: () => {
      versaoEsperando = true;
      void reavaliar();
    },
    aplicarAtualizacao,
    encerrar: () => {
      pararReavaliacao();
      window.removeEventListener(EVENTO_DADOS_SINCRONIZADOS, aoSincronizar);
    },
  };
}

/**
 * Verificação periódica de versão nova: usar no `onRegisteredSW`.
 *
 * Usa `registration.update()`. NÃO usar `updateSW()` para isso: no modo
 * 'prompt' ele manda SKIP_WAITING e trocaria a versão sem perguntar.
 */
export function agendarVerificacaoDeUpdate(
  registro: ServiceWorkerRegistration | undefined,
  intervaloMs = INTERVALO_VERIFICACAO_UPDATE_MS,
): ReturnType<typeof setInterval> | null {
  if (!registro) return null;
  return setInterval(() => {
    // Sem rede o update falha; tenta de novo no próximo ciclo.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    registro.update().catch(() => {});
  }, intervaloMs);
}
