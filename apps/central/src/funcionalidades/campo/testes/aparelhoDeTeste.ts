import { vi } from 'vitest';

export type AparelhoDeTeste = {
  readonly abreSemSinal: 'sim' | 'nao' | 'sem_suporte';
  readonly protegido: 'sim' | 'nao' | 'sem_suporte';
  readonly instalado: 'sim' | 'nao' | 'sem_suporte';
  readonly aceitaProteger: 'sim' | 'nao';
};

const PRONTO: AparelhoDeTeste = { abreSemSinal: 'sim', protegido: 'sim', instalado: 'nao', aceitaProteger: 'sim' };
const ORIGEM = 'https://central.test';
const PAGINA = { url: `${ORIGEM}/index.html?__WB_REVISION__=1` };

type RegistroDeTeste = { readonly scope: string; active: object | null };

function trabalhadorDeTeste(registro: RegistroDeTeste) {
  return Object.assign(new EventTarget(), {
    controller: null,
    ready: new Promise<never>(() => undefined),
    getRegistration: () => Promise.resolve(registro),
  });
}

export function montarAparelho(opcoes: Partial<AparelhoDeTeste> = {}) {
  const { abreSemSinal, protegido, instalado, aceitaProteger } = { ...PRONTO, ...opcoes };
  const registro: RegistroDeTeste = { scope: `${ORIGEM}/`, active: abreSemSinal === 'sim' ? {} : null };
  const trabalhador = trabalhadorDeTeste(registro);
  const armazenamento = {
    persisted: () => (protegido === 'sem_suporte' ? Promise.reject(new Error()) : Promise.resolve(protegido === 'sim')),
    persist: () => Promise.resolve(aceitaProteger === 'sim'),
    estimate: () => Promise.resolve({ usage: 2_000_000, quota: 3_000_000_000 }),
  };
  const cache = {
    keys: () => Promise.resolve([PAGINA]),
    match: () => Promise.resolve({ text: () => Promise.resolve('<div id="raiz"></div>') }),
  };
  Object.defineProperty(window.navigator, 'storage', { configurable: true, value: armazenamento });
  if (abreSemSinal !== 'sem_suporte') {
    Object.defineProperty(window.navigator, 'serviceWorker', { configurable: true, value: trabalhador });
    vi.stubGlobal('caches', {
      keys: () => Promise.resolve([`workbox-precache-v2-${ORIGEM}/`]),
      open: () => Promise.resolve(cache),
    });
  }
  vi.stubGlobal('matchMedia', instalado === 'sem_suporte' ? undefined : () => ({ matches: instalado === 'sim' }));
  return {
    terminarInstalacao: () => {
      registro.active = {};
      trabalhador.dispatchEvent(new Event('controllerchange'));
    },
  };
}

export function desmontarAparelho(): void {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window.navigator, 'storage');
  Reflect.deleteProperty(window.navigator, 'serviceWorker');
}
