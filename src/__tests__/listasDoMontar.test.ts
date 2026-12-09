import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = resolve(__dirname, '../..');
const caminhoDoMontar = join(raiz, 'supabase/tests/replica_local/montar.sh');
const pastaDosTestes = join(raiz, 'supabase/tests');
const NOMES_DAS_LISTAS = ['TESTES_ESTADO_FINAL', 'TESTES_COM_DADOS'] as const;
const ENTRADA = /^[a-z0-9_]+$/;

function lerLista(nome: string, linhas: ReadonlyArray<string>, problemas: string[]): string[] {
  const indice = linhas.findIndex((linha) => linha.trimStart().startsWith(`${nome}=(`));
  if (indice < 0) {
    problemas.push(`${nome}: lista não encontrada no montar.sh`);
    return [];
  }
  const linhaDaAbertura = linhas[indice] ?? '';
  const posicao = linhaDaAbertura.indexOf(`${nome}=(`);
  const depois = linhaDaAbertura.slice(posicao + nome.length + 2);
  const entradas: string[] = [];
  const inline = /^([^)]*)\)/.exec(depois.trim());
  if (inline !== null) {
    const conteudo = (inline[1] ?? '').trim();
    if (conteudo !== '') {
      problemas.push(`${nome}: a lista está em uma linha só; use uma entrada por linha`);
      entradas.push(...conteudo.split(/\s+/));
    }
    return entradas;
  }
  if (depois.trim() !== '') {
    problemas.push(`${nome}: a abertura da lista tem entradas na mesma linha; use uma entrada por linha`);
    entradas.push(...depois.trim().split(/\s+/));
  }
  for (let i = indice + 1; i < linhas.length; i += 1) {
    const texto = (linhas[i] ?? '').trim();
    const numero = i + 1;
    if (texto === ')') return entradas;
    if (texto === '') continue;
    if (texto.includes(')')) {
      const antes = texto.slice(0, texto.indexOf(')')).trim();
      if (antes !== '') entradas.push(...antes.split(/\s+/));
      problemas.push(`${nome}: a linha ${numero} fecha a lista junto com uma entrada; deixe o ) sozinho`);
      return entradas;
    }
    const partes = texto.split(/\s+/);
    if (partes.length > 1) problemas.push(`${nome}: a linha ${numero} tem mais de uma entrada; use uma por linha`);
    for (const parte of partes) {
      if (!ENTRADA.test(parte)) problemas.push(`${nome}: a linha ${numero} não é um nome de teste válido: ${parte}`);
      entradas.push(parte);
    }
  }
  problemas.push(`${nome}: a lista não fecha com ) sozinho`);
  return entradas;
}

function problemasDasListas(conteudo: string): string[] {
  const problemas: string[] = [];
  const linhas = conteudo.split('\n');
  const listas = NOMES_DAS_LISTAS.map((nome) => ({ nome, entradas: lerLista(nome, linhas, problemas) }));
  const donoDaEntrada = new Map<string, string>();
  for (const { nome, entradas } of listas) {
    const vistas = new Set<string>();
    for (const entrada of entradas) {
      if (vistas.has(entrada)) problemas.push(`${nome}: "${entrada}" aparece duas vezes`);
      vistas.add(entrada);
      const dono = donoDaEntrada.get(entrada);
      if (dono !== undefined && dono !== nome) problemas.push(`"${entrada}" aparece em ${dono} e em ${nome}`);
      donoDaEntrada.set(entrada, nome);
    }
  }
  const arquivos = readdirSync(pastaDosTestes)
    .filter((arquivo) => arquivo.endsWith('.sql'))
    .map((arquivo) => arquivo.slice(0, -4));
  for (const arquivo of arquivos) {
    if (!donoDaEntrada.has(arquivo)) {
      problemas.push(`${arquivo}.sql não está em TESTES_ESTADO_FINAL nem em TESTES_COM_DADOS`);
    }
  }
  return problemas;
}

describe('A1.6 · as listas do montar.sh não conflitam entre PRs', () => {
  it('tem uma entrada por linha, sem repetição, e cobrem todos os testes', () => {
    const problemas = problemasDasListas(readFileSync(caminhoDoMontar, 'utf8'));
    expect(problemas, problemas.join('\n')).toEqual([]);
  });

  it('mantém o merge=union do montar.sh para adições no fim não conflitarem', () => {
    const linhas = readFileSync(join(raiz, '.gitattributes'), 'utf8')
      .split('\n')
      .map((linha) => linha.trim());
    expect(linhas).toContain('supabase/tests/replica_local/montar.sh merge=union');
  });
});
