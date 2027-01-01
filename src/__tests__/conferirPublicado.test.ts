import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  FUNCOES_SEM_LOGIN,
  compararPublicado,
  declaradoNoRepositorio,
  funcoesSemLoginNoConfig,
  lerPublicado,
  pastasNasMigrations,
  totaisPorTipo,
} from '../../scripts/conferir-publicado.mjs';
import { PROJETO_DE_HOMOLOGACAO, PROJETOS_DO_APP_ANTIGO } from '../../scripts/projetos-da-central.mjs';

const raiz = resolve(__dirname, '../..');
const config = readFileSync(resolve(raiz, 'supabase/config.toml'), 'utf8');

function gestaoSimulada(funcoes: unknown, pastas: unknown, status = 200) {
  const chamadas: Array<{ url: string; metodo: unknown }> = [];
  const buscar = async (url: string, init?: Record<string, unknown>) => {
    chamadas.push({ url, metodo: init?.method });
    const corpo = url.endsWith('/functions') ? funcoes : pastas;
    return { ok: status === 200, status, json: async () => corpo };
  };
  return { buscar, chamadas };
}

describe('SAA-255 · o que o repositório declara', () => {
  it('toda função sem login tem um motivo escrito, e nenhum motivo sobra', () => {
    expect(funcoesSemLoginNoConfig(config)).toEqual(Object.keys(FUNCOES_SEM_LOGIN).sort());
    expect(Object.values(FUNCOES_SEM_LOGIN).every((motivo) => motivo.length > 20)).toBe(true);
  });

  it('nenhuma pasta de arquivos da Central é pública', () => {
    const { pastas, funcoes } = declaradoNoRepositorio(raiz);
    expect([...pastas.keys()].sort()).toEqual(['anexos', 'campo-fotos', 'contrato', 'despesa-documentos', 'entrega']);
    expect([...pastas.values()].some(Boolean)).toBe(false);
    expect(funcoes.get('salvar-formula')).toBe(true);
    expect(funcoes.get('aceitar-convite')).toBe(false);
  });

  it('recusa uma declaração de pasta que não sabe ler, em vez de ignorar', () => {
    expect(() => pastasNasMigrations(['INSERT INTO storage.buckets SELECT * FROM outra;'])).toThrow(/não lê/);
  });
});

describe('SAA-255 · a comparação com o que está publicado', () => {
  const declarado = {
    funcoes: new Map([
      ['salvar', true],
      ['abrir', false],
    ]),
    pastas: new Map([['fotos', false]]),
  };

  it('igual ao repositório não tem diferença', () => {
    expect(compararPublicado(declarado, declarado)).toEqual([]);
  });

  it('aponta o que sobra, o que falta e o que está com acesso diferente', () => {
    const diferencas = compararPublicado(declarado, {
      funcoes: new Map([
        ['salvar', false],
        ['antiga', true],
      ]),
      pastas: new Map([
        ['fotos', true],
        ['solta', false],
      ]),
    });
    expect(diferencas).toEqual([
      { tipo: 'funcao_faltando', nome: 'abrir' },
      { tipo: 'funcao_sobrando', nome: 'antiga' },
      { tipo: 'funcao_com_login_diferente', nome: 'salvar' },
      { tipo: 'pasta_com_acesso_diferente', nome: 'fotos' },
      { tipo: 'pasta_sobrando', nome: 'solta' },
    ]);
    const totais = totaisPorTipo(diferencas).join('\n');
    expect(totais).toContain('1 função publicada que o repositório não tem');
    expect(totais).not.toMatch(/antiga|solta|fotos|salvar/);
  });
});

describe('SAA-255 · a leitura do projeto', () => {
  it('só lê, e só nos dois endereços da gestão', async () => {
    const gestao = gestaoSimulada([{ slug: 'salvar', verify_jwt: true }], [{ id: 'fotos', public: false }]);
    const publicado = await lerPublicado({ ref: PROJETO_DE_HOMOLOGACAO, token: 'falso', buscar: gestao.buscar });
    expect(publicado).toEqual({ funcoes: new Map([['salvar', true]]), pastas: new Map([['fotos', false]]) });
    const base = `https://api.supabase.com/v1/projects/${PROJETO_DE_HOMOLOGACAO}`;
    expect(gestao.chamadas).toEqual([
      { url: `${base}/functions`, metodo: 'GET' },
      { url: `${base}/storage/buckets`, metodo: 'GET' },
    ]);
  });

  it('não lê o projeto do app antigo nem roda sem token', async () => {
    const gestao = gestaoSimulada([], []);
    for (const ref of PROJETOS_DO_APP_ANTIGO) {
      await expect(lerPublicado({ ref, token: 'falso', buscar: gestao.buscar })).rejects.toThrow('só lê os projetos');
    }
    await expect(
      lerPublicado({ ref: PROJETO_DE_HOMOLOGACAO, token: ' ', buscar: gestao.buscar }),
    ).rejects.toThrow('SUPABASE_ACCESS_TOKEN');
    expect(gestao.chamadas).toEqual([]);
  });

  it('falha com resposta recusada ou em formato inesperado, sem dar por certo', async () => {
    const recusada = gestaoSimulada([], [], 403);
    await expect(
      lerPublicado({ ref: PROJETO_DE_HOMOLOGACAO, token: 'falso', buscar: recusada.buscar }),
    ).rejects.toThrow('HTTP 403');
    const estranha = gestaoSimulada([{ slug: 'salvar' }], []);
    await expect(
      lerPublicado({ ref: PROJETO_DE_HOMOLOGACAO, token: 'falso', buscar: estranha.buscar }),
    ).rejects.toThrow('formato inesperado');
  });
});

describe('SAA-255 · o workflow do conferidor', () => {
  const workflow = readFileSync(resolve(raiz, '.github/workflows/conferir-publicado.yml'), 'utf8');

  it('só roda à mão, na main, com leitura', () => {
    expect(workflow).toContain("if: ${{ github.ref == 'refs/heads/main' }}");
    expect(workflow).toMatch(/^on:\n {2}workflow_dispatch:\n\n/m);
    expect(workflow).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(workflow).not.toMatch(/BANCO_URL|SUPABASE_SECRET_KEY/);
  });
});
