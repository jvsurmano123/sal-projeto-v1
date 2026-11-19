/**
 * Estado do service worker (shell offline) visível para o usuário (issue #9).
 *
 * Antes, se o SW não instalasse (3G que cai, cota de armazenamento, precache grande), o app
 * seguia abrindo online e NADA avisava: o usuário só descobria no campo. Aqui o estado vira
 * dado de primeira classe: `ativo`, `verificando`, `nao-instalado` (não ficou pronto no prazo),
 * `erro` (registro/instalação falhou) e `sem-suporte`. Os erros ficam guardados no aparelho
 * (últimos 5) para diagnóstico.
 */

export type EstadoSw = 'verificando' | 'ativo' | 'nao-instalado' | 'erro' | 'sem-suporte';
export type OrigemErroSw = 'registro' | 'instalacao' | 'tempo-esgotado';

export interface ErroSw {
  mensagem: string;
  origem: OrigemErroSw;
  /** Epoch ms. */
  em: number;
}

export const CHAVE_ERROS_SW = 'sal:erros-sw';
/** Depois de abrir o app, o SW tem este tempo para ficar ativo antes de avisarmos. */
export const TEMPO_MAXIMO_ATIVACAO_MS = 15_000;
const MAX_ERROS_GUARDADOS = 5;
const MAX_MENSAGEM = 300;

let estado: EstadoSw = 'verificando';
let temporizador: ReturnType<typeof setTimeout> | undefined;
const ouvintes = new Set<() => void>();

function avisar() {
  for (const fn of [...ouvintes]) fn();
}

function definir(novo: EstadoSw) {
  if (estado === novo) return;
  estado = novo;
  avisar();
}

export function estadoSw(): EstadoSw {
  return estado;
}

export function ouvirEstadoSw(fn: () => void): () => void {
  ouvintes.add(fn);
  return () => {
    ouvintes.delete(fn);
  };
}

export function errosRegistrados(): ErroSw[] {
  try {
    const bruto = localStorage.getItem(CHAVE_ERROS_SW);
    const lista = bruto ? (JSON.parse(bruto) as unknown) : [];
    return Array.isArray(lista) ? (lista as ErroSw[]) : [];
  } catch {
    return [];
  }
}

function mensagemDe(erro: unknown): string {
  const texto = erro instanceof Error ? erro.message || erro.name : typeof erro === 'string' ? erro : 'erro desconhecido';
  return texto.slice(0, MAX_MENSAGEM);
}

/** Registra a falha (localmente, para suporte) e passa o estado para `erro` ou `nao-instalado`. */
export function registrarErroSw(erro: unknown, origem: OrigemErroSw): void {
  const novo: ErroSw = { mensagem: mensagemDe(erro), origem, em: Date.now() };
  try {
    localStorage.setItem(CHAVE_ERROS_SW, JSON.stringify([novo, ...errosRegistrados()].slice(0, MAX_ERROS_GUARDADOS)));
  } catch {
    /* sem armazenamento: o aviso na tela continua valendo */
  }
  definir(origem === 'tempo-esgotado' ? 'nao-instalado' : 'erro');
}

function armarPrazo() {
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    temporizador = undefined;
    if (estado === 'verificando') {
      registrarErroSw(
        new Error(`O service worker não ficou ativo em ${TEMPO_MAXIMO_ATIVACAO_MS / 1000} s`),
        'tempo-esgotado',
      );
    }
  }, TEMPO_MAXIMO_ATIVACAO_MS);
}

/**
 * Acompanha `navigator.serviceWorker.ready`: se não resolver em `TEMPO_MAXIMO_ATIVACAO_MS`,
 * o estado vira `nao-instalado`; se resolver depois, volta a `ativo` (o aviso some).
 */
export function iniciarMonitorSw(container: ServiceWorkerContainer | undefined): void {
  if (!container) {
    definir('sem-suporte');
    return;
  }
  armarPrazo();
  acompanharInstalacao(container);
  void container.ready.then(
    () => {
      if (temporizador) clearTimeout(temporizador);
      temporizador = undefined;
      definir('ativo');
    },
    () => {
      /* ready não rejeita na prática; se rejeitar, o prazo acima avisa */
    },
  );
}

/**
 * O registro só existe depois que o plugin registra o SW (no `load` da página): olha a cada 2 s
 * enquanto o estado for `verificando` e passa a observar a instalação assim que ele aparecer,
 * para avisar da falha de instalação antes do prazo.
 */
function acompanharInstalacao(container: ServiceWorkerContainer) {
  const vistos = new WeakSet<object>();
  const olhar = async () => {
    try {
      const registro = await container.getRegistration();
      if (registro && !vistos.has(registro)) {
        vistos.add(registro);
        observarInstalacao(registro);
      }
    } catch {
      /* getRegistration pode falhar em contexto inseguro: o prazo cobre */
    }
  };
  void olhar();
  const intervalo = setInterval(() => {
    if (estado !== 'verificando') {
      clearInterval(intervalo);
      return;
    }
    void olhar();
  }, 2000);
}

interface RegistroObservavel {
  installing: ServiceWorker | null;
  active: ServiceWorker | null;
  addEventListener: (tipo: 'updatefound', fn: () => void) => void;
}

/**
 * A falha de `install` do Workbox (um asset do precache que não baixa) NÃO rejeita o
 * `register()`: o worker novo só vira `redundant`. Sem SW ativo, isso é erro de instalação.
 * (Com um SW antigo ativo, é só uma atualização que falhou: o offline atual continua valendo.)
 */
export function observarInstalacao(registro: RegistroObservavel): void {
  const observar = (worker: ServiceWorker | null) => {
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && !registro.active) {
        registrarErroSw(new Error('A instalação do service worker falhou (precache incompleto)'), 'instalacao');
      }
    });
  };
  observar(registro.installing);
  registro.addEventListener('updatefound', () => observar(registro.installing));
}

/**
 * "Tentar de novo": desfaz um registro preso (que nunca ativou) e registra o `/sw.js` outra vez;
 * se já está ativo, só pede atualização. Em dev (SW de desenvolvimento) só atualiza.
 */
export async function tentarDeNovoSw(
  container: ServiceWorkerContainer | undefined,
  { dev = import.meta.env.DEV }: { dev?: boolean } = {},
): Promise<void> {
  if (!container) return;
  definir('verificando');
  try {
    const existente = await container.getRegistration();
    if (existente?.active || dev) {
      await existente?.update();
    } else {
      if (existente) await existente.unregister();
      await container.register('/sw.js', { scope: '/' });
    }
    armarPrazo();
    void container.ready.then(() => {
      if (temporizador) clearTimeout(temporizador);
      temporizador = undefined;
      definir('ativo');
    });
  } catch (erro) {
    registrarErroSw(erro, 'registro');
  }
}

/** Só para testes. */
export function __reiniciarEstadoSw(): void {
  if (temporizador) clearTimeout(temporizador);
  temporizador = undefined;
  estado = 'verificando';
  ouvintes.clear();
}
