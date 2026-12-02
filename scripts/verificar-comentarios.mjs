import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const PASTAS_VERIFICADAS = ['packages', 'apps/central', 'supabase/functions', 'supabase/seed'];
const PASTA_DE_MIGRATIONS = 'supabase/migrations';
const MIGRATION_DA_CENTRAL = /_(central|migracao)_.*\.sql$/;
const ARQUIVOS_GERADOS = new Set(['packages/contratos/src/banco.gerado.ts']);
const EXCECAO_REFERENCIA_DE_TIPOS = /^\/\/\/\s*<reference\s+types="[^"]+"\s*\/>$/;

const PASTAS_IGNORADAS = new Set(['node_modules', 'dist', 'coverage', '.turbo']);
const EXTENSOES_DE_CODIGO = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']);

const DIRETIVAS_PROIBIDAS = [
  'eslint-disable',
  '@ts-ignore',
  '@ts-expect-error',
  '@ts-nocheck',
  'deno-lint-ignore',
  '@vite-ignore',
  'TODO',
  'FIXME',
];

const linhaDaPosicao = (texto, posicao) => texto.slice(0, posicao).split('\n').length;

const motivoDoComentario = (comentario) => {
  const diretiva = DIRETIVAS_PROIBIDAS.find((nome) => comentario.includes(nome));
  return diretiva ? `diretiva proibida "${diretiva}" em comentário` : 'comentário';
};

const achado = (texto, posicao, comentario) => ({
  linha: linhaDaPosicao(texto, posicao),
  motivo: motivoDoComentario(comentario),
});

const ehExcecaoPermitida = (caminho, comentario) =>
  caminho.endsWith('.d.ts') && EXCECAO_REFERENCIA_DE_TIPOS.test(comentario.trim());

const varianteDaLinguagem = (extensao) =>
  ['.tsx', '.jsx', '.js', '.mjs', '.cjs'].includes(extensao) ? ts.LanguageVariant.JSX : ts.LanguageVariant.Standard;

const tipoDoScript = (extensao) =>
  ({
    '.ts': ts.ScriptKind.TS,
    '.mts': ts.ScriptKind.TS,
    '.cts': ts.ScriptKind.TS,
    '.tsx': ts.ScriptKind.TSX,
    '.jsx': ts.ScriptKind.JSX,
  })[extensao] ?? (varianteDaLinguagem(extensao) === ts.LanguageVariant.JSX ? ts.ScriptKind.JSX : ts.ScriptKind.JS);

const tokensDoArquivo = (arquivo) => {
  const tokens = [];
  const visitar = (no) => {
    if (no.kind === ts.SyntaxKind.JsxText) return;
    const filhos = no.getChildren(arquivo);
    if (filhos.length === 0) tokens.push(no);
    filhos.forEach(visitar);
  };
  visitar(arquivo);
  return tokens;
};

const comentariosEmCodigo = (caminho, texto) => {
  const arquivo = ts.createSourceFile(caminho, texto, ts.ScriptTarget.Latest, true, tipoDoScript(extname(caminho)));
  const inicios = new Map();
  const guardar = (faixas) => (faixas ?? []).forEach((faixa) => inicios.set(faixa.pos, faixa.end));
  tokensDoArquivo(arquivo).forEach((token) => {
    guardar(ts.getLeadingCommentRanges(texto, token.pos));
    guardar(ts.getTrailingCommentRanges(texto, token.pos));
  });
  return [...inicios.entries()]
    .sort(([a], [b]) => a - b)
    .map(([inicio, fim]) => ({ inicio, comentario: texto.slice(inicio, fim) }))
    .filter(({ comentario }) => !ehExcecaoPermitida(caminho, comentario))
    .map(({ inicio, comentario }) => achado(texto, inicio, comentario));
};

const fimDoTexto = (texto, inicio, aspas, aceitaBarra) => {
  for (let i = inicio + 1; i < texto.length; i += 1) {
    if (aceitaBarra && texto[i] === '\\') i += 1;
    else if (texto[i] === aspas && texto[i + 1] === aspas) i += 1;
    else if (texto[i] === aspas) return i + 1;
  }
  return texto.length;
};

const DELIMITADOR_DOLAR = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/;

const fimDoBloco = (texto, inicio) => {
  const fim = texto.indexOf('*/', inicio + 2);
  return fim === -1 ? texto.length : fim + 2;
};

const fimDaLinha = (texto, inicio) => {
  const fim = texto.indexOf('\n', inicio);
  return fim === -1 ? texto.length : fim;
};

const ehPrefixoDeEscape = (texto, i) => /[eE]/.test(texto[i - 1] ?? '') && !/[A-Za-z0-9_]/.test(texto[i - 2] ?? '');

const comentariosEmSql = (texto) => {
  const achados = [];
  let i = 0;
  while (i < texto.length) {
    const atual = texto[i];
    const proximo = texto[i + 1];
    const delimitador = atual === '$' && !/[A-Za-z0-9_]/.test(texto[i - 1] ?? '') ? texto.slice(i).match(DELIMITADOR_DOLAR) : null;
    if (atual === '-' && proximo === '-') {
      const fim = fimDaLinha(texto, i);
      achados.push(achado(texto, i, texto.slice(i, fim)));
      i = fim;
    } else if (atual === '/' && proximo === '*') {
      const fim = fimDoBloco(texto, i);
      achados.push(achado(texto, i, texto.slice(i, fim)));
      i = fim;
    } else if (atual === "'") {
      i = fimDoTexto(texto, i, "'", ehPrefixoDeEscape(texto, i));
    } else if (atual === '"') {
      i = fimDoTexto(texto, i, '"', false);
    } else if (delimitador) {
      const fim = texto.indexOf(delimitador[0], i + delimitador[0].length);
      i = fim === -1 ? texto.length : fim + delimitador[0].length;
    } else {
      i += 1;
    }
  }
  return achados;
};

const comentariosEmCss = (texto) => {
  const achados = [];
  let i = 0;
  while (i < texto.length) {
    if (texto[i] === '/' && texto[i + 1] === '*') {
      const fim = fimDoBloco(texto, i);
      achados.push(achado(texto, i, texto.slice(i, fim)));
      i = fim;
    } else if (texto[i] === "'" || texto[i] === '"') {
      i = fimDoTexto(texto, i, texto[i], true);
    } else {
      i += 1;
    }
  }
  return achados;
};

const posicaoDoErroDeJson = (texto, erro) => {
  const linhaColuna = /line (\d+) column/.exec(erro.message);
  if (linhaColuna) return Number(linhaColuna[1]);
  const posicao = /position (\d+)/.exec(erro.message);
  return posicao ? linhaDaPosicao(texto, Number(posicao[1])) : 1;
};

const problemasEmJson = (texto) => {
  try {
    JSON.parse(texto);
    return [];
  } catch (erro) {
    return [{ linha: posicaoDoErroDeJson(texto, erro), motivo: 'JSON inválido ou com comentário: precisa passar em JSON.parse' }];
  }
};

const deveVerificar = (caminho) => {
  const extensao = extname(caminho);
  return EXTENSOES_DE_CODIGO.has(extensao) || ['.sql', '.css', '.json'].includes(extensao);
};

export function verificarTexto(caminho, texto) {
  const extensao = extname(caminho);
  if (EXTENSOES_DE_CODIGO.has(extensao)) return comentariosEmCodigo(caminho, texto);
  if (extensao === '.sql') return comentariosEmSql(texto);
  if (extensao === '.css') return comentariosEmCss(texto);
  if (extensao === '.json') return problemasEmJson(texto);
  return [];
}

const listarArquivos = (pasta) =>
  readdirSync(pasta).flatMap((nome) => {
    if (PASTAS_IGNORADAS.has(nome)) return [];
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? listarArquivos(caminho) : [caminho];
  });

export function arquivosVerificados(raiz) {
  const dasPastas = PASTAS_VERIFICADAS.map((pasta) => join(raiz, pasta))
    .filter((pasta) => existsSync(pasta))
    .flatMap(listarArquivos)
    .filter(deveVerificar);
  const migrations = join(raiz, PASTA_DE_MIGRATIONS);
  const daCentral = existsSync(migrations)
    ? readdirSync(migrations)
        .filter((nome) => MIGRATION_DA_CENTRAL.test(nome))
        .map((nome) => join(migrations, nome))
    : [];
  return [...dasPastas, ...daCentral]
    .map((caminho) => relative(raiz, caminho).split(sep).join('/'))
    .filter((caminho) => !ARQUIVOS_GERADOS.has(caminho))
    .sort();
}

export function verificarRaiz(raiz) {
  return arquivosVerificados(raiz).flatMap((arquivo) =>
    verificarTexto(arquivo, readFileSync(join(raiz, arquivo), 'utf8')).map((problema) => ({ arquivo, ...problema })),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
  const total = arquivosVerificados(raiz).length;
  const problemas = verificarRaiz(raiz);
  if (problemas.length > 0) {
    problemas.forEach(({ arquivo, linha, motivo }) => console.error(`${arquivo}:${linha}: ${motivo}`));
    console.error(
      `\nERRO: ${problemas.length} problema(s) em código novo da Central. Código sem comentários (ENG-199, ENG-123): o porquê vai no nome do teste, no commit, no PR e nas ADRs.`,
    );
    process.exit(1);
  }
  console.log(`ok: ${total} arquivo(s) sem comentários (ENG-199)`);
}
