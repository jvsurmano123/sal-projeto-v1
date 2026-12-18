import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import configuracao, {
  dependenciasSemMapaNoDesenvolvimento,
  NOME_DO_PLUGIN_SEM_MAPA,
  opcoesDoPwa,
  PORTA_DA_PREVIA,
  PORTA_DE_DESENVOLVIMENTO,
  semMapaDaDependencia,
} from './vite.config';

const PASTA_DO_APP = dirname(fileURLToPath(import.meta.url));
const SAIDA_DESCARTAVEL = mkdtempSync(join(tmpdir(), 'central-build-'));
const MILISSEGUNDOS_PARA_O_BUILD_RECUSAR = 60_000;

const AMBIENTE_VALIDO = {
  VITE_SUPABASE_URL: 'https://abcdefgh.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'sb_publishable_de_teste',
  VITE_ENDERECO_DO_APP_ATUAL: 'https://app-atual.maxima.test/',
};

function construirCom(variaveis: Readonly<Record<string, string>>) {
  return spawnSync('pnpm', ['exec', 'vite', 'build', '--outDir', SAIDA_DESCARTAVEL, '--emptyOutDir'], {
    cwd: PASTA_DO_APP,
    env: { PATH: process.env['PATH'] ?? '', HOME: process.env['HOME'] ?? '', ...variaveis },
    encoding: 'utf8',
    timeout: MILISSEGUNDOS_PARA_O_BUILD_RECUSAR,
  });
}

afterAll(() => {
  rmSync(SAIDA_DESCARTAVEL, { recursive: true, force: true });
});

const PORTA_DO_APP_ATUAL = 5173;

describe('D-703 · manual seção 18 ponto 6 · a Central roda num endereço separado do app atual', () => {
  it('o dev da Central usa porta própria, diferente da do app atual, e não troca de porta sozinho', () => {
    expect(PORTA_DE_DESENVOLVIMENTO).not.toBe(PORTA_DO_APP_ATUAL);
    expect(configuracao.server).toEqual({ port: PORTA_DE_DESENVOLVIMENTO, strictPort: true });
  });

  it('a prévia do build usa outra porta própria, fixa', () => {
    expect(new Set([PORTA_DO_APP_ATUAL, PORTA_DE_DESENVOLVIMENTO, PORTA_DA_PREVIA]).size).toBe(3);
    expect(configuracao.preview).toEqual({ port: PORTA_DA_PREVIA, strictPort: true });
  });
});

describe('D-703 · PWA da Central com service worker que abre sem rede', () => {
  it('o service worker é registrado pelo próprio build, sem código de tela', () => {
    expect(opcoesDoPwa.injectRegister).toBe('script-defer');
  });

  it('o service worker guarda o app inteiro e responde qualquer rota com o index.html quando não há rede', () => {
    expect(opcoesDoPwa.strategies).toBe('injectManifest');
    expect(opcoesDoPwa.injectManifest.globPatterns).toEqual(['**/*.{js,css,html}']);
    const servico = readFileSync(join(PASTA_DO_APP, 'src', opcoesDoPwa.filename), 'utf8');
    expect(servico).toContain('precacheAndRoute(self.__WB_MANIFEST)');
    expect(servico).toContain("createHandlerBoundToURL('index.html')");
  });

  it('D5 · C2 · a versão nova só assume com o pedido SKIP_WAITING, como no generateSW com script-defer', () => {
    expect(opcoesDoPwa.registerType).toBe('autoUpdate');
    expect(opcoesDoPwa.injectRegister).toBe('script-defer');
    const servico = readFileSync(join(PASTA_DO_APP, 'src', opcoesDoPwa.filename), 'utf8');
    expect(servico).toContain("'SKIP_WAITING'");
    expect(servico.match(/self\.skipWaiting\(\)/g)).toHaveLength(1);
    expect(servico).not.toContain('clientsClaim');
  });
});

describe('ENG-170 · D-731 · o build da Central valida o ambiente antes de empacotar', () => {
  it('a validação do ambiente é o primeiro plugin do Vite, no dev, no build e na prévia', () => {
    expect(configuracao.plugins?.[0]).toMatchObject({ name: 'central:validar-ambiente' });
  });

  it(
    'o build recusa a chave sb_secret_ sem imprimir o valor',
    () => {
      const chave = 'sb_secret_super_secreta_123';
      const resultado = construirCom({ ...AMBIENTE_VALIDO, VITE_SUPABASE_ANON_KEY: chave });
      expect(resultado.status).not.toBe(0);
      expect(resultado.stderr).toContain('VITE_SUPABASE_ANON_KEY recebeu uma chave de serviço (service_role/secret)');
      expect(resultado.stdout + resultado.stderr).not.toContain(chave);
    },
    MILISSEGUNDOS_PARA_O_BUILD_RECUSAR,
  );

  it(
    'o build para dizendo qual variável falta',
    () => {
      const resultado = construirCom({ ...AMBIENTE_VALIDO, VITE_ENDERECO_DO_APP_ATUAL: '' });
      expect(resultado.status).not.toBe(0);
      expect(resultado.stderr).toContain('Falta VITE_ENDERECO_DO_APP_ATUAL.');
    },
    MILISSEGUNDOS_PARA_O_BUILD_RECUSAR,
  );
});

describe('D-743 · o dev server do vite 8.1 serve as dependências sem o mapa embutido', () => {
  const plugin = dependenciasSemMapaNoDesenvolvimento();

  it('roda só no dev, depois dos outros plugins, e está na configuração', () => {
    expect(plugin.apply).toBe('serve');
    expect(plugin.enforce).toBe('post');
    const nomes = (configuracao.plugins ?? [])
      .flat()
      .flatMap((item) => (typeof item === 'object' && item !== null && 'name' in item ? [item.name] : []));
    expect(nomes).toContain(NOME_DO_PLUGIN_SEM_MAPA);
  });

  it('descarta o mapa das dependências pré-empacotadas e mantém o código', () => {
    expect(semMapaDaDependencia('export const a = 1;', '/app/node_modules/.vite/deps/lucide-react.js?v=abc')).toEqual({
      code: 'export const a = 1;',
      map: { mappings: '' },
    });
  });

  it('não toca no código do próprio app', () => {
    expect(semMapaDaDependencia('export const a = 1;', '/app/src/main.tsx')).toBeNull();
  });
});
