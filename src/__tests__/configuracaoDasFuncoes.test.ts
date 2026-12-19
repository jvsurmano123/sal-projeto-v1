import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = resolve(__dirname, '../..');
const pastaDasConfiguracao = join(raiz, 'supabase/config.toml');
const IMPORT_MAP = './functions/deno.json';
const SECAO_DE_FUNCAO = /^\[functions\.([a-z0-9-]+)\]$/;
const FUNCOES_PUBLICAS_SEM_JWT = [
  'aceitar-convite',
  'distribuir-avisos',
  'recalcular-derivados',
  'primeiro-acesso',
  'abrir-entrega',
  'mcp',
] as const;

type SecaoDaFuncao = { readonly nome: string; readonly linhas: ReadonlyArray<string> };

function secoesDasFuncoes(conteudo: string): SecaoDaFuncao[] {
  const secoes: { nome: string; linhas: string[] }[] = [];
  let atual: { nome: string; linhas: string[] } | undefined;
  for (const linha of conteudo.split('\n')) {
    const texto = linha.trim();
    const partes = SECAO_DE_FUNCAO.exec(texto);
    if (partes !== null) {
      atual = { nome: partes[1] ?? '', linhas: [] };
      secoes.push(atual);
      continue;
    }
    if (texto.startsWith('[')) atual = undefined;
    else atual?.linhas.push(texto);
  }
  return secoes;
}

function pastasDasFuncoes(raizDoRepositorio: string): string[] {
  return readdirSync(join(raizDoRepositorio, 'supabase/functions'), { withFileTypes: true })
    .filter((entrada) => entrada.isDirectory() && entrada.name !== '_compartilhado')
    .map((entrada) => entrada.name)
    .sort();
}

function semCorrespondencia(nomes: ReadonlyArray<string>, outros: ReadonlyArray<string>): string[] {
  const conjunto = new Set(outros);
  return nomes.filter((nome) => !conjunto.has(nome));
}

describe('D-998 · o config.toml declara todas as Edge Functions publicáveis', () => {
  const secoes = secoesDasFuncoes(readFileSync(pastaDasConfiguracao, 'utf8'));
  const pastas = pastasDasFuncoes(raiz);
  const declaradas = secoes.map((secao) => secao.nome);

  it('tem uma entrada para cada pasta de função, e nenhuma entrada sem pasta', () => {
    expect(semCorrespondencia(pastas, declaradas)).toEqual([]);
    expect(semCorrespondencia(declaradas, pastas)).toEqual([]);
  });

  it('toda entrada usa o import_map das funções', () => {
    const semMapa = secoes
      .filter((secao) => !secao.linhas.includes(`import_map = "${IMPORT_MAP}"`))
      .map((secao) => secao.nome);
    expect(semMapa).toEqual([]);
  });

  it('só as funções públicas de serviço têm verify_jwt = false, e as demais não declaram verify_jwt', () => {
    const comJwtDesligado = secoes
      .filter((secao) => secao.linhas.includes('verify_jwt = false'))
      .map((secao) => secao.nome);
    const comQualquerJwt = secoes
      .filter((secao) => secao.linhas.some((linha) => linha.startsWith('verify_jwt')))
      .map((secao) => secao.nome);
    expect(comJwtDesligado).toEqual(FUNCOES_PUBLICAS_SEM_JWT);
    expect(comQualquerJwt).toEqual(FUNCOES_PUBLICAS_SEM_JWT);
  });

  it('acusa a remoção de uma entrada', () => {
    expect(semCorrespondencia(['aprovar-documento', 'salvar-documento-do-cliente'], ['aprovar-documento'])).toEqual([
      'salvar-documento-do-cliente',
    ]);
  });
});
