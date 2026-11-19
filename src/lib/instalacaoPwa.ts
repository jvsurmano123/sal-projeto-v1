/**
 * Instalação do PWA e armazenamento persistente.
 *
 * O app guarda dias de registros sem internet no IndexedDB. Sem armazenamento
 * persistente o navegador pode apagar esses dados (falta de espaço; no iPhone,
 * o Safari apaga dados de sites sem uso por 7 dias). Instalar na tela inicial
 * protege os dados e, no Chrome, costuma liberar o `persist()`.
 *
 * - `pedirArmazenamentoPersistente()`: pede `navigator.storage.persist()` uma
 *   vez só (o Firefox mostra um pedido de permissão; não pode repetir).
 * - `avaliarSituacaoArmazenamento()`: decide qual aviso mostrar (ou nenhum).
 * - `iniciarCapturaDoPromptDeInstalacao()`: guarda o `beforeinstallprompt`
 *   (Android/Chrome), que dispara cedo, antes do React montar.
 */

/** Evento `beforeinstallprompt` (não está no lib.dom do TypeScript). */
export interface EventoPromptInstalacao extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Qual aviso mostrar:
 * - `ios-instalar`: iPhone/iPad no navegador (dados somem após 7 dias sem uso);
 * - `instalar`: outros aparelhos, app aberto no navegador;
 * - `persistencia`: app instalado, mas o navegador não garantiu o armazenamento;
 * - `null`: nada a avisar.
 */
export type SituacaoArmazenamento = 'ios-instalar' | 'instalar' | 'persistencia' | null;

let pedidoPersistencia: Promise<boolean | null> | null = null;

/**
 * Pede armazenamento persistente (uma vez por carregamento da página).
 * `true` persistente, `false` negado, `null` API indisponível.
 */
export function pedirArmazenamentoPersistente(): Promise<boolean | null> {
  if (!pedidoPersistencia) {
    pedidoPersistencia = (async () => {
      const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
      if (!storage || (typeof storage.persist !== 'function' && typeof storage.persisted !== 'function')) {
        return null;
      }
      try {
        if (typeof storage.persisted === 'function' && (await storage.persisted())) return true;
        if (typeof storage.persist === 'function') return await storage.persist();
        return false;
      } catch {
        return false;
      }
    })();
  }
  return pedidoPersistencia;
}

let jaPediuAposLogin = false;

/**
 * Pede de novo, UMA vez, depois do login. Antes do login o navegador ainda não
 * viu o usuário usar o app (o Chrome decide pelo engajamento) e costuma negar;
 * depois de logar a chance de conceder é maior. Nunca rejeita; as chamadas
 * seguintes devolvem o resultado do mesmo pedido.
 */
export function pedirArmazenamentoPersistenteAposLogin(): Promise<boolean | null> {
  if (!jaPediuAposLogin) {
    jaPediuAposLogin = true;
    pedidoPersistencia = null; // descarta o "não" de antes do login e pergunta de novo
  }
  return pedirArmazenamentoPersistente();
}

/** Volta ao estado inicial (testes). */
export function reiniciarPedidosDePersistencia(): void {
  pedidoPersistencia = null;
  jaPediuAposLogin = false;
}

/** iPhone, iPod ou iPad (o iPadOS se apresenta como Mac com tela de toque). */
export function ehAparelhoIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (/iPad|iPhone|iPod/i.test(navigator.userAgent)) return true;
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
}

/** App aberto como aplicativo instalado (tela inicial), não numa aba do navegador. */
export function appEstaInstalado(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia !== 'function') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  );
}

export async function avaliarSituacaoArmazenamento(): Promise<SituacaoArmazenamento> {
  const instalado = appEstaInstalado();
  if (!instalado) return ehAparelhoIOS() ? 'ios-instalar' : 'instalar';
  const persistente = await pedirArmazenamentoPersistente();
  return persistente === false ? 'persistencia' : null;
}

// =============================================================================
// PROMPT DE INSTALAÇÃO (beforeinstallprompt — Android/Chrome)
// =============================================================================

let promptGuardado: EventoPromptInstalacao | null = null;
const ouvintes = new Set<(prompt: EventoPromptInstalacao | null) => void>();
let capturaIniciada = false;

function avisarOuvintes() {
  ouvintes.forEach((ouvinte) => ouvinte(promptGuardado));
}

/** Chamar no boot (main.tsx): o evento costuma disparar antes do React montar. */
export function iniciarCapturaDoPromptDeInstalacao(): void {
  if (capturaIniciada || typeof window === 'undefined') return;
  capturaIniciada = true;
  window.addEventListener('beforeinstallprompt', (evento) => {
    // Impede o mini-infobar padrão; o app oferece o botão "Instalar" no aviso.
    evento.preventDefault();
    promptGuardado = evento as EventoPromptInstalacao;
    avisarOuvintes();
  });
  window.addEventListener('appinstalled', () => {
    promptGuardado = null;
    avisarOuvintes();
  });
}

export function obterPromptDeInstalacao(): EventoPromptInstalacao | null {
  return promptGuardado;
}

/** Recebe o prompt atual sempre que mudar. Devolve a função para parar de ouvir. */
export function ouvirPromptDeInstalacao(ouvinte: (prompt: EventoPromptInstalacao | null) => void): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

/** Abre o pedido de instalação do navegador. `true` se o usuário aceitou. */
export async function abrirPromptDeInstalacao(): Promise<boolean> {
  const prompt = promptGuardado;
  if (!prompt) return false;
  // O mesmo evento só pode ser usado uma vez.
  promptGuardado = null;
  avisarOuvintes();
  try {
    await prompt.prompt();
    const escolha = await prompt.userChoice;
    return escolha.outcome === 'accepted';
  } catch {
    return false;
  }
}

/** Só para testes: esquece o pedido de persistência e o prompt guardado. */
export function reiniciarEstadoInstalacaoParaTestes(): void {
  pedidoPersistencia = null;
  promptGuardado = null;
  ouvintes.clear();
}
