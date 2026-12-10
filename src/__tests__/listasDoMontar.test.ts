import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = resolve(__dirname, '../..');
const pastaDosTestes = join(raiz, 'supabase/tests');
const pastaDaReplica = join(pastaDosTestes, 'replica_local');
const NOMES_DAS_LISTAS = ['testes_estado_final', 'testes_com_dados'] as const;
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

describe('A1.6.1 · as listas do montar.sh não conflitam entre PRs', () => {
  it('tem uma entrada por linha, em ordem alfabética, sem espaço nem CR, cobrem todos os .sql', () => {
    const problemas = problemasDasListas();
    expect(problemas, problemas.join('\n')).toEqual([]);
  });

  it('recusa lista fora de ordem, entrada com espaço e linha com CR, indicando a linha', () => {
    const foraDeOrdem = problemasDaLista('testes_estado_final', 'b\na\n').problemas.join('\n');
    expect(foraDeOrdem).toContain('testes_estado_final.txt:2');
    expect(foraDeOrdem).toContain('fora de ordem alfabética');

    const comEspaco = problemasDaLista('testes_com_dados', 'a \n').problemas.join('\n');
    expect(comEspaco).toContain('testes_com_dados.txt:1');
    expect(comEspaco).toContain('espaço');

    const comCr = problemasDaLista('testes_estado_final', 'a\r\nb\n').problemas.join('\n');
    expect(comCr).toContain('testes_estado_final.txt:1');
    expect(comCr).toContain('\\r');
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
