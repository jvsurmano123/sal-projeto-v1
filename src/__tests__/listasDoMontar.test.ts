import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = resolve(__dirname, '../..');
const pastaDosTestes = join(raiz, 'supabase/tests');
const pastaDaReplica = join(pastaDosTestes, 'replica_local');
const NOMES_DAS_LISTAS = ['testes_com_dados'] as const;
const ENTRADA = /^[a-z0-9_]+$/;

type LinhaDaLista = { readonly numero: number; readonly entrada: string };
type Lista = { readonly problemas: readonly string[]; readonly entradas: readonly LinhaDaLista[] };

function problemasDaLista(nome: string, conteudo: string): Lista {
  const problemas: string[] = [];
  const entradas: LinhaDaLista[] = [];
  const linhas = (conteudo.endsWith('\n') ? conteudo.slice(0, -1) : conteudo).split('\n');
  linhas.forEach((texto, indice) => {
    const numero = indice + 1;
    if (texto === '') return;
    if (texto.includes('\r')) {
      problemas.push(`${nome}.txt:${numero}: fim de linha \\r; salve com LF e tire o \\r`);
      return;
    }
    if (texto !== texto.trim()) {
      problemas.push(`${nome}.txt:${numero}: espaço no começo ou no fim de "${texto}"; deixe só o nome`);
      return;
    }
    if (!ENTRADA.test(texto)) {
      problemas.push(`${nome}.txt:${numero}: entrada inválida "${texto}"; use uma por linha, só [a-z0-9_]`);
      return;
    }
    entradas.push({ numero, entrada: texto });
  });
  for (let indice = 1; indice < entradas.length; indice += 1) {
    const anterior = entradas[indice - 1];
    const atual = entradas[indice];
    if (anterior !== undefined && atual !== undefined && atual.entrada < anterior.entrada) {
      problemas.push(
        `${nome}.txt:${atual.numero}: "${atual.entrada}" está fora de ordem alfabética; ponha depois de "${anterior.entrada}"`,
      );
    }
  }
  return { problemas, entradas };
}

function lerLista(nome: string): Lista {
  const caminho = join(pastaDaReplica, `${nome}.txt`);
  if (!existsSync(caminho)) {
    return {
      problemas: [`${nome}.txt: arquivo não encontrado em supabase/tests/replica_local`],
      entradas: [],
    };
  }
  return problemasDaLista(nome, readFileSync(caminho, 'utf8'));
}

function problemasDasListas(): string[] {
  const problemas: string[] = [];
  const listas = NOMES_DAS_LISTAS.map((nome) => ({ nome, ...lerLista(nome) }));
  const donoDaEntrada = new Map<string, string>();
  for (const { nome, problemas: problemasDaListaAtual, entradas } of listas) {
    problemas.push(...problemasDaListaAtual);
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
  return problemas;
}

type LinhaDeCodigo = { readonly numero: number; readonly texto: string };

function linhasDeCodigo(conteudo: string): LinhaDeCodigo[] {
  return conteudo
    .split('\n')
    .map((texto, indice) => ({ numero: indice + 1, texto: texto.trim() }))
    .filter(({ texto }) => texto !== '' && !texto.startsWith('--'));
}

function problemasDoTeste(arquivo: string, conteudo: string): string[] {
  const problemas: string[] = [];
  const codigo = linhasDeCodigo(conteudo);
  const primeiro = codigo[0];
  if (primeiro?.texto !== 'BEGIN;') {
    problemas.push(`${arquivo}:${primeiro?.numero ?? 1}: comece o teste com BEGIN;`);
  }
  const ultimo = codigo.at(-1);
  if (ultimo?.texto !== 'ROLLBACK;' && !ultimo?.texto.endsWith('replica_local/fim.sql')) {
    problemas.push(`${arquivo}:${ultimo?.numero ?? 1}: termine com \\ir replica_local/fim.sql ou ROLLBACK;`);
  }
  const commit = conteudo.split('\n').findIndex((texto) => /^\s*COMMIT\b/i.test(texto));
  if (commit >= 0) problemas.push(`${arquivo}:${commit + 1}: não use COMMIT; use ROLLBACK ou o fim.sql`);
  return problemas;
}

function estadoFinalNoBash(pasta: string, lista: string): { readonly status: number | null; readonly saida: string; readonly erro: string } {
  const script = `set -euo pipefail; source "${join(pastaDaReplica, 'lerListas.sh')}"; testes_do_estado_final "${pasta}" "${lista}"`;
  const resultado = spawnSync('bash', ['--noprofile', '--norc', '-c', script], { encoding: 'utf8' });
  return { status: resultado.status, saida: resultado.stdout, erro: resultado.stderr };
}

describe('A1.6.1 · as listas do montar.sh não conflitam entre PRs', () => {
  it('a lista dos testes com dados tem uma entrada por linha, em ordem alfabética, sem espaço nem CR, e todo .sql existe', () => {
    const problemas = problemasDasListas();
    expect(problemas, problemas.join('\n')).toEqual([]);
  });

  it('recusa lista fora de ordem, entrada com espaço e linha com CR, indicando a linha', () => {
    const foraDeOrdem = problemasDaLista('testes_com_dados', 'b\na\n').problemas.join('\n');
    expect(foraDeOrdem).toContain('testes_com_dados.txt:2');
    expect(foraDeOrdem).toContain('fora de ordem alfabética');

    const comEspaco = problemasDaLista('testes_com_dados', 'a \n').problemas.join('\n');
    expect(comEspaco).toContain('testes_com_dados.txt:1');
    expect(comEspaco).toContain('espaço');

    const comCr = problemasDaLista('testes_com_dados', 'a\r\nb\n').problemas.join('\n');
    expect(comCr).toContain('testes_com_dados.txt:1');
    expect(comCr).toContain('\\r');
  });

  it('todo .sql de supabase/tests roda uma vez: os da lista com dados lá, e todos os outros no estado final, sem lista para editar', () => {
    const lista = join(pastaDaReplica, 'testes_com_dados.txt');
    const comDados = lerLista('testes_com_dados').entradas.map(({ entrada }) => entrada);
    const todos = readdirSync(pastaDosTestes)
      .filter((arquivo) => arquivo.endsWith('.sql'))
      .map((arquivo) => arquivo.slice(0, -4))
      .sort();
    const resultado = estadoFinalNoBash(pastaDosTestes, lista);
    expect(resultado.status, resultado.erro).toBe(0);
    const estadoFinal = resultado.saida.split('\n').filter((linha) => linha !== '');
    expect(estadoFinal).toEqual(todos.filter((nome) => !comDados.includes(nome)));
    expect([...estadoFinal, ...comDados].sort()).toEqual(todos);
    expect(existsSync(join(pastaDaReplica, 'testes_estado_final.txt'))).toBe(false);
  });

  it('um .sql novo entra no estado final sozinho, e um da lista com dados fica de fora', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'estado-final-'));
    try {
      for (const nome of ['b_novo', 'a_com_dados', 'c_outro']) writeFileSync(join(pasta, `${nome}.sql`), 'BEGIN;\nROLLBACK;\n');
      writeFileSync(join(pasta, 'nao_e_teste.txt'), '');
      const lista = join(pasta, 'com_dados.txt');
      writeFileSync(lista, 'a_com_dados\n');
      const resultado = estadoFinalNoBash(pasta, lista);
      expect(resultado.status, resultado.erro).toBe(0);
      expect(resultado.saida).toBe('b_novo\nc_outro\n');
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  });

  it('o montar.sh roda o estado final pela descoberta e falha se ela vier vazia', () => {
    const montar = readFileSync(join(pastaDaReplica, 'montar.sh'), 'utf8');
    expect(montar).toContain('testes_do_estado_final "$TESTES" "$AQUI/testes_com_dados.txt"');
    expect(montar).toContain('for t in "${TESTES_ESTADO_FINAL[@]}"; do');
    expect(montar).toContain('for t in "${TESTES_COM_DADOS[@]}"; do');
    expect(montar).toMatch(/\[ "\$\{#TESTES_ESTADO_FINAL\[@\]\}" -gt 0 \] \|\| \{ echo "FALHOU/);
  });

  it('todo teste começa com BEGIN, termina com fim.sql/ROLLBACK e não tem COMMIT', () => {
    const problemas: string[] = [];
    for (const arquivo of readdirSync(pastaDosTestes).filter((nome) => nome.endsWith('.sql'))) {
      problemas.push(...problemasDoTeste(arquivo, readFileSync(join(pastaDosTestes, arquivo), 'utf8')));
    }
    expect(problemas, problemas.join('\n')).toEqual([]);
  });

  it('recusa um teste sem BEGIN, sem fim e com COMMIT', () => {
    const problemas = problemasDoTeste('teste_ruim.sql', '-- cabeçalho\nSELECT 1;\nCOMMIT;').join('\n');
    expect(problemas).toContain('comece o teste com BEGIN;');
    expect(problemas).toContain('termine com');
    expect(problemas).toContain('não use COMMIT');
  });

  it('não usa merge=union nas listas', () => {
    const caminho = join(raiz, '.gitattributes');
    const conteudo = existsSync(caminho) ? readFileSync(caminho, 'utf8') : '';
    expect(conteudo).not.toContain('merge=union');
  });

  it('lê as listas sem mapfile, com o mesmo resultado, no bash', () => {
    const montar = readFileSync(join(pastaDaReplica, 'montar.sh'), 'utf8');
    expect(montar).not.toContain('mapfile');
    const pasta = mkdtempSync(join(tmpdir(), 'listas-'));
    try {
      const amostra = join(pasta, 'amostra.txt');
      writeFileSync(amostra, 'b\n\na\n');
      const script = `source "${join(pastaDaReplica, 'lerListas.sh')}"; ler_lista "${amostra}"`;
      const resultado = spawnSync('bash', ['--noprofile', '--norc', '-c', script], { encoding: 'utf8' });
      expect(resultado.status, resultado.stderr).toBe(0);
      expect(resultado.stdout).toBe('b\na\n');
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  });
});
