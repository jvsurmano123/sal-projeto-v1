import { describe, expect, it } from 'vitest';
import { conferirAberturaSemSinal, type PartesDoNavegador } from './abreSemSinal.ts';

const ORIGEM = 'https://central.test';
const PRECACHE = `workbox-precache-v2-${ORIGEM}/`;
const PAGINA =
  '<script id="registro" src="/registerSW.js"></script><script type="module" src="/assets/index-a1.js"></script><link rel="stylesheet" href="/assets/index-b2.css">';
const COMPLETO: Readonly<Record<string, string>> = {
  '/index.html?__WB_REVISION__=1': PAGINA,
  '/assets/index-a1.js': 'js',
  '/assets/index-b2.css': 'css',
};

function navegador(
  caches: Readonly<Record<string, Readonly<Record<string, string>>>>,
  active: object | null = {},
): PartesDoNavegador {
  return {
    lerRegistro: () => Promise.resolve({ scope: `${ORIGEM}/`, active }),
    lerCaches: () => ({
      keys: () => Promise.resolve(Object.keys(caches)),
      open: (nome) => {
        const guardados = new Map(
          Object.entries(caches[nome] ?? {}).map(([caminho, texto]) => [`${ORIGEM}${caminho}`, texto]),
        );
        return Promise.resolve({
          keys: () => Promise.resolve([...guardados.keys()].map((url) => ({ url }))),
          match: (url) => {
            const texto = guardados.get(url);
            return Promise.resolve(texto === undefined ? undefined : { text: () => Promise.resolve(texto) });
          },
        });
      },
    }),
  };
}

describe('10.1 · a Central abre mesmo sem sinal', () => {
  it('sim quando há registro ativo, página inicial e os arquivos dela guardados', async () => {
    expect(await conferirAberturaSemSinal(navegador({ [PRECACHE]: COMPLETO }))).toBe('sim');
  });

  it('não enquanto instala pela primeira vez, mesmo com arquivos já guardados', async () => {
    expect(await conferirAberturaSemSinal(navegador({ [PRECACHE]: COMPLETO }, null))).toBe('nao');
  });

  it('não quando nunca foi registrado', async () => {
    const semRegistro = { ...navegador({ [PRECACHE]: COMPLETO }), lerRegistro: () => Promise.resolve(undefined) };
    expect(await conferirAberturaSemSinal(semRegistro)).toBe('nao');
  });

  it.each([
    ['o celular apagou tudo', {}],
    ['falta a página inicial', { [PRECACHE]: { '/assets/index-a1.js': 'js' } }],
    ['falta um arquivo da página', { [PRECACHE]: { '/index.html': PAGINA, '/assets/index-a1.js': 'js' } }],
    ['está guardado em outro lugar', { imagens: COMPLETO }],
  ])('não quando %s', async (_, caches) => {
    expect(await conferirAberturaSemSinal(navegador(caches))).toBe('nao');
  });

  it('com duas versões guardadas, basta uma completa', async () => {
    const duas = { '/index.html?__WB_REVISION__=2': '<script src="/assets/index-novo.js">', ...COMPLETO };
    expect(await conferirAberturaSemSinal(navegador({ [PRECACHE]: duas }))).toBe('sim');
  });

  it('não dá para saber sem suporte ou quando o navegador recusa a leitura', async () => {
    const completo = navegador({ [PRECACHE]: COMPLETO });
    const recusa = () => {
      throw new Error('SecurityError');
    };
    expect(await conferirAberturaSemSinal({ ...completo, lerRegistro: undefined })).toBe('sem_suporte');
    expect(await conferirAberturaSemSinal({ ...completo, lerCaches: undefined })).toBe('sem_suporte');
    expect(await conferirAberturaSemSinal({ ...completo, lerCaches: recusa })).toBe('sem_suporte');
  });
});
