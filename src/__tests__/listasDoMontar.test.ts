import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = resolve(__dirname, '../..');
const pastaDosTestes = join(raiz, 'supabase/tests');
const pastaDaReplica = join(pastaDosTestes, 'replica_local');
const NOMES_DAS_LISTAS = ['testes_estado_final', 'testes_com_dados'] as const;
const ENTRADA = /^[a-z0-9_]+$/;

type LinhaDaLista = { readonly numero: number; readonly entrada: string };

function lerLista(nome: string, problemas: string[]): LinhaDaLista[] {
  const caminho = join(pastaDaReplica, `${nome}.txt`);
  if (!existsSync(caminho)) {
    problemas.push(`${nome}.txt: arquivo não encontrado em supabase/tests/replica_local`);
    return [];
  }
  const conteudo = readFileSync(caminho, 'utf8');
  const linhas = (conteudo.endsWith('\n') ? conteudo.slice(0, -1) : conteudo).split('\n');
  const entradas: LinhaDaLista[] = [];
  linhas.forEach((texto, indice) => {
    const numero = indice + 1;
    const limpo = texto.trim();
    if (limpo === '') return;
    const partes = limpo.split(/\s+/);
    if (partes.length > 1) problemas.push(`${nome}.txt:${numero}: mais de uma entrada na linha; use uma por linha`);
    for (const parte of partes) {
      if (!ENTRADA.test(parte)) problemas.push(`${nome}.txt:${numero}: entrada inválida "${parte}"`);
      entradas.push({ numero, entrada: parte });
    }
  });
  return entradas;
}

function problemasDasListas(): string[] {
  const problemas: string[] = [];
  const listas = NOMES_DAS_LISTAS.map((nome) => ({ nome, entradas: lerLista(nome, problemas) }));
  const donoDaEntrada = new Map<string, string>();
  for (const { nome, entradas } of listas) {
    const vistas = new Set<string>();
    for (const { numero, entrada } of entradas) {
      if (vistas.has(entrada)) problemas.push(`${nome}.txt:${numero}: "${entrada}" aparece duas vezes`);
      vistas.add(entrada);
      const dono = donoDaEntrada.get(entrada);
      if (dono !== undefined && dono !== nome) problemas.push(`"${entrada}" aparece em ${dono}.txt e em ${nome}.txt`);
      donoDaEntrada.set(entrada, nome);
      if (!existsSync(join(pastaDosTestes, `${entrada}.sql`))) {
        problemas.push(`${nome}.txt:${numero}: a entrada "${entrada}" não tem ${entrada}.sql; tire a linha`);
      }
    }
  }
  const arquivos = readdirSync(pastaDosTestes)
    .filter((arquivo) => arquivo.endsWith('.sql'))
    .map((arquivo) => arquivo.slice(0, -4));
  for (const arquivo of arquivos) {
    if (!donoDaEntrada.has(arquivo)) {
      problemas.push(`${arquivo}.sql não está em testes_estado_final.txt nem em testes_com_dados.txt`);
    }
  }
  return problemas;
}

describe('A1.6 · as listas do montar.sh não conflitam entre PRs', () => {
  it('tem uma entrada por linha, sem repetição, cobrem todos os .sql e cada entrada tem .sql', () => {
    const problemas = problemasDasListas();
    expect(problemas, problemas.join('\n')).toEqual([]);
  });

  it('declara merge=union só nos dois .txt das listas', () => {
    const linhas = readFileSync(join(raiz, '.gitattributes'), 'utf8')
      .split('\n')
      .map((linha) => linha.trim())
      .filter((linha) => linha !== '');
    expect(linhas).toContain('supabase/tests/replica_local/testes_estado_final.txt merge=union');
    expect(linhas).toContain('supabase/tests/replica_local/testes_com_dados.txt merge=union');
    expect(linhas.some((linha) => linha.includes('montar.sh') && linha.includes('merge=union'))).toBe(false);
  });
});
