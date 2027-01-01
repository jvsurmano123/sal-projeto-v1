export type ChecagemDoAparelho = 'sim' | 'nao' | 'sem_suporte';

type CacheDoAparelho = {
  readonly keys: () => Promise<ReadonlyArray<{ readonly url: string }>>;
  readonly match: (
    url: string,
    opcoes: { readonly ignoreVary: true },
  ) => Promise<{ readonly text: () => Promise<string> } | undefined>;
};

export type PartesDoNavegador = {
  readonly lerRegistro:
    (() => Promise<{ readonly scope: string; readonly active: object | null } | undefined>) | undefined;
  readonly lerCaches:
    | (() => {
        readonly keys: () => Promise<ReadonlyArray<string>>;
        readonly open: (nome: string) => Promise<CacheDoAparelho>;
      })
    | undefined;
};

const PAGINA_INICIAL = '/index.html';
const ARQUIVO_DA_CENTRAL = /(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g;

function caminhoDe(url: string): string {
  return new URL(url).pathname;
}

async function guardaACentral(cache: CacheDoAparelho): Promise<boolean> {
  const urls = (await cache.keys()).map(({ url }) => url);
  const guardados = new Set(urls.map(caminhoDe));
  for (const url of urls.filter((guardada) => caminhoDe(guardada) === PAGINA_INICIAL)) {
    const pagina = (await (await cache.match(url, { ignoreVary: true }))?.text()) ?? '';
    const arquivos = [...pagina.matchAll(ARQUIVO_DA_CENTRAL)].map(([, arquivo = '']) => arquivo);
    if (pagina !== '' && arquivos.every((arquivo) => guardados.has(arquivo))) return true;
  }
  return false;
}

export async function conferirAberturaSemSinal({
  lerRegistro,
  lerCaches,
}: PartesDoNavegador): Promise<ChecagemDoAparelho> {
  if (lerRegistro === undefined || lerCaches === undefined) return 'sem_suporte';
  try {
    const registro = await lerRegistro();
    if (registro === undefined || registro.active === null) return 'nao';
    const caches = lerCaches();
    const nomes = (await caches.keys()).filter(
      (nome) => nome.includes('-precache-') && nome.endsWith(`-${registro.scope}`),
    );
    const guardam = await Promise.all(nomes.map(async (nome) => guardaACentral(await caches.open(nome))));
    return guardam.includes(true) ? 'sim' : 'nao';
  } catch {
    return 'sem_suporte';
  }
}

export function partesDoNavegador(): PartesDoNavegador {
  return {
    lerRegistro: 'serviceWorker' in navigator ? () => navigator.serviceWorker.getRegistration() : undefined,
    lerCaches: 'caches' in window ? () => window.caches : undefined,
  };
}

export function observarAberturaSemSinal(aoMudar: () => void): () => void {
  let ativo = true;
  const avisar = () => {
    if (ativo && document.visibilityState !== 'hidden') aoMudar();
  };
  const trabalhador = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
  document.addEventListener('visibilitychange', avisar);
  trabalhador?.addEventListener('controllerchange', avisar);
  trabalhador?.ready.then(avisar, () => undefined);
  return () => {
    ativo = false;
    document.removeEventListener('visibilitychange', avisar);
    trabalhador?.removeEventListener('controllerchange', avisar);
  };
}
