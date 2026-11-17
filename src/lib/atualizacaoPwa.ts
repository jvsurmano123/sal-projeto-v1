/**
 * Atualização do PWA com aviso ao usuário (registerType: 'prompt').
 *
 * Como funciona:
 *   1. O service worker novo é baixado e fica em "waiting" (não assume sozinho).
 *   2. O vite-plugin-pwa chama `onNeedRefresh` → marcamos a atualização como disponível
 *      e o componente <AvisoNovaVersao /> aparece.
 *   3. O usuário toca em "Atualizar" → `aplicarAtualizacao()` manda SKIP_WAITING para o
 *      SW novo; quando ele assume o controle, o plugin recarrega a página.
 *
 * Verificação de versão nova: `registration.update()` a cada hora e sempre que o app
 * volta para a frente (celular) ou a internet volta. NUNCA chamar `updateSW()` para
 * "verificar": no modo prompt ele força a troca de versão e recarrega a página.
 */

export type AplicarAtualizacao = (recarregar?: boolean) => Promise<void>;

type Ouvinte = (disponivel: boolean) => void;

export const INTERVALO_VERIFICACAO_MS = 60 * 60 * 1000;
/** Evita verificar de novo toda vez que o usuário alterna de aba rapidamente. */
export const INTERVALO_MINIMO_ENTRE_VERIFICACOES_MS = 5 * 60 * 1000;

let disponivel = false;
let aplicar: AplicarAtualizacao | undefined;
const ouvintes = new Set<Ouvinte>();

function avisar() {
  for (const ouvinte of ouvintes) ouvinte(disponivel);
}

export function atualizacaoDisponivel(): boolean {
  return disponivel;
}

export function marcarAtualizacaoDisponivel(): void {
  if (disponivel) return;
  disponivel = true;
  avisar();
}

export function ouvirAtualizacao(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

export function definirAplicador(fn: AplicarAtualizacao | undefined): void {
  aplicar = fn;
}

/** Tempo máximo esperando o SW novo assumir antes de recarregar mesmo assim. */
export const ESPERA_MAXIMA_TROCA_MS = 8_000;

let recarregando = false;
function recarregarUmaVez() {
  if (recarregando) return;
  recarregando = true;
  window.location.reload();
}

/**
 * Ativa o service worker novo e recarrega a página quando ele assumir o controle.
 *
 * Não dependemos só do reload do vite-plugin-pwa: ele só recarrega se a aba JÁ era
 * controlada por um SW quando abriu. No primeiro uso (o SW instalou nesta mesma sessão)
 * a versão nova assumiria sem recarregar e a tela ficaria na versão antiga.
 */
export async function aplicarAtualizacao(): Promise<void> {
  const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
  if (!aplicar || !sw) {
    recarregarUmaVez();
    return;
  }
  sw.addEventListener('controllerchange', recarregarUmaVez, { once: true });
  setTimeout(recarregarUmaVez, ESPERA_MAXIMA_TROCA_MS);
  await aplicar(true);
}

interface RegistroMinimo {
  update: () => Promise<unknown>;
  installing?: ServiceWorker | null;
}

/**
 * Agenda verificações de versão nova. Retorna uma função que cancela tudo (usada nos testes).
 */
export function agendarVerificacoes(
  registro: RegistroMinimo,
  agora: () => number = () => Date.now(),
): () => void {
  let ultima = agora();

  const verificar = (forcar = false) => {
    if (registro.installing) return; // já está baixando uma versão
    if (!forcar && agora() - ultima < INTERVALO_MINIMO_ENTRE_VERIFICACOES_MS) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    ultima = agora();
    registro.update().catch(() => {
      /* sem rede ou servidor fora: tenta na próxima */
    });
  };

  const timer = setInterval(() => verificar(true), INTERVALO_VERIFICACAO_MS);
  const aoVoltarParaFrente = () => {
    if (document.visibilityState === 'visible') verificar();
  };
  const aoVoltarInternet = () => verificar();

  document.addEventListener('visibilitychange', aoVoltarParaFrente);
  window.addEventListener('online', aoVoltarInternet);

  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', aoVoltarParaFrente);
    window.removeEventListener('online', aoVoltarInternet);
  };
}

/** Só para testes. */
export function __reiniciarAtualizacaoPwa(): void {
  disponivel = false;
  recarregando = false;
  aplicar = undefined;
  ouvintes.clear();
}
