import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PASTA_DOS_WORKFLOWS = '.github/workflows';
export const PASTA_DAS_ACOES = '.github/actions';
export const SHA_DO_COMMIT = /^[0-9a-f]{40}$/;
export const DIGEST_DA_IMAGEM = /@sha256:[0-9a-f]{64}$/;
export const TAG_LEGIVEL = /^v\d+(\.\d+)*$/;

const LINHA_COM_USES = /(?:^|[\s{-])["']?uses["']?\s*:/;
const LINHA_USES = /^\s*(?:-\s*)?\{?\s*uses:\s*['"]?([^\s'"#}]+)['"]?\s*\}?\s*(?:#\s*(.*))?$/;

function problema(arquivo, linha, referencia, motivo) {
  return { arquivo, linha, referencia, motivo };
}

function verificarReferencia(arquivo, linha, referencia, tag) {
  if (referencia.startsWith('./')) return [];
  if (referencia.startsWith('docker://')) {
    return DIGEST_DA_IMAGEM.test(referencia)
      ? []
      : [problema(arquivo, linha, referencia, 'imagem sem digest sha256')];
  }
  const partes = referencia.split('@');
  const fixada = partes.length === 2 ? partes[1] : '';
  if (!SHA_DO_COMMIT.test(fixada)) {
    return [problema(arquivo, linha, referencia, 'não está fixada pelo SHA do commit')];
  }
  if (tag === undefined || !TAG_LEGIVEL.test(tag)) {
    return [problema(arquivo, linha, referencia, 'falta a tag legível no comentário (# vX.Y.Z)')];
  }
  return [];
}

export function problemasNoTexto(conteudo, arquivo) {
  const linhas = conteudo.split('\n');
  return linhas.flatMap((texto, indice) => {
    if (!LINHA_COM_USES.test(texto)) return [];
    const achado = LINHA_USES.exec(texto);
    if (achado === null) {
      return [problema(arquivo, indice + 1, texto.trim(), 'linha com uses: não reconhecida')];
    }
    const comentario = achado[2] === undefined ? undefined : achado[2].trim();
    const tag = comentario === undefined || comentario === '' ? undefined : comentario.split(/\s+/)[0];
    return verificarReferencia(arquivo, indice + 1, achado[1], tag);
  });
}

export function arquivosDeActions(raiz) {
  const workflows = join(raiz, PASTA_DOS_WORKFLOWS);
  const acoes = join(raiz, PASTA_DAS_ACOES);
  const doWorkflow = readdirSync(workflows)
    .filter((arquivo) => arquivo.endsWith('.yml') || arquivo.endsWith('.yaml'))
    .map((arquivo) => join(PASTA_DOS_WORKFLOWS, arquivo));
  const dasAcoes = readdirSync(acoes)
    .map((pasta) => join(PASTA_DAS_ACOES, pasta, 'action.yml'))
    .filter((arquivo) => existsSync(join(raiz, arquivo)));
  return [...doWorkflow, ...dasAcoes];
}

export function verificarRaiz(raiz) {
  return arquivosDeActions(raiz).flatMap((arquivo) => problemasNoTexto(readFileSync(join(raiz, arquivo), 'utf8'), arquivo));
}

function principal() {
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const problemas = verificarRaiz(raiz);
  if (problemas.length === 0) {
    console.log('ok: toda action de terceiro está fixada pelo SHA, com a tag no comentário (D-1004, ENG-120)');
    return;
  }
  problemas.forEach(({ arquivo, linha, referencia, motivo }) =>
    console.error(`${arquivo}:${linha}: ${referencia} ${motivo}`),
  );
  console.error(`\nERRO: ${problemas.length} linha(s) com uses: fora do padrão. Fixe pela tag oficial com "uses: dono/repo@<sha> # vX.Y.Z".`);
  process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
