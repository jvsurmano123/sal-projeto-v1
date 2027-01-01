import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import { ENDERECO_DA_GESTAO } from './expor-schema-central.mjs';
import { PROJETOS_DA_CENTRAL } from './projetos-da-central.mjs';
import { funcoesPublicadas } from './sondar-funcoes.mjs';

export const ESPERA_MAXIMA_MS = 15000;

export const FUNCOES_SEM_LOGIN = {
  'abrir-entrega': 'quem recebe o link da entrega não tem conta; o token do link é a permissão',
  'aceitar-convite': 'a pessoa ainda não tem conta; o token do convite é a permissão',
  'distribuir-avisos': 'quem chama é o agendador do banco, com a chave de serviço',
  mcp: 'a função confere a credencial de cada conexão por conta própria',
  'primeiro-acesso': 'a pessoa ainda não tem sessão; o código provisório é a permissão',
  'recalcular-derivados': 'quem chama é o agendador do banco, com a chave de serviço',
};

export const TIPOS_DE_DIFERENCA = {
  funcao_sobrando: 'função publicada que o repositório não tem',
  funcao_faltando: 'função do repositório que não está publicada',
  funcao_com_login_diferente: 'função com exigência de login diferente da declarada',
  pasta_sobrando: 'pasta de arquivos que o repositório não tem',
  pasta_faltando: 'pasta de arquivos do repositório que não existe no projeto',
  pasta_com_acesso_diferente: 'pasta de arquivos com acesso público diferente do declarado',
};

export function funcoesSemLoginNoConfig(toml) {
  return toml
    .split(/^(?=\[)/m)
    .filter((bloco) => /^\s*verify_jwt\s*=\s*false\b/m.test(bloco))
    .flatMap((bloco) => /^\[functions\.([a-z0-9-]+)\]/.exec(bloco)?.[1] ?? [])
    .sort();
}

export function pastasNasMigrations(textos) {
  const pastas = new Map();
  for (const texto of textos) {
    for (const [insercao] of texto.matchAll(/INSERT INTO storage\.buckets[\s\S]*?;/gi)) {
      const linhas = [...insercao.matchAll(/\(\s*'([a-z0-9-]+)'\s*,\s*'[^']*'\s*,\s*(true|false)\b/gi)];
      if (linhas.length === 0) throw new Error('há uma pasta de arquivos declarada num formato que o conferidor não lê');
      for (const [, nome, publico] of linhas) pastas.set(nome, publico.toLowerCase() === 'true');
    }
  }
  return pastas;
}

export function declaradoNoRepositorio(raiz) {
  const pasta = join(raiz, 'supabase/migrations');
  const migrations = readdirSync(pasta)
    .filter((nome) => nome.endsWith('.sql'))
    .sort()
    .map((nome) => readFileSync(join(pasta, nome), 'utf8'));
  const semLogin = new Set(funcoesSemLoginNoConfig(readFileSync(join(raiz, 'supabase/config.toml'), 'utf8')));
  return {
    funcoes: new Map(funcoesPublicadas(raiz).map((nome) => [nome, !semLogin.has(nome)])),
    pastas: pastasNasMigrations(migrations),
  };
}

function comparar(declarado, publicado, [sobrando, faltando, diferente]) {
  const diferencas = [];
  for (const [nome, valor] of publicado) {
    if (!declarado.has(nome)) diferencas.push({ tipo: sobrando, nome });
    else if (declarado.get(nome) !== valor) diferencas.push({ tipo: diferente, nome });
  }
  for (const nome of declarado.keys()) {
    if (!publicado.has(nome)) diferencas.push({ tipo: faltando, nome });
  }
  return diferencas.sort((a, b) => a.nome.localeCompare(b.nome));
}

export function compararPublicado(declarado, publicado) {
  return [
    ...comparar(declarado.funcoes, publicado.funcoes, [
      'funcao_sobrando',
      'funcao_faltando',
      'funcao_com_login_diferente',
    ]),
    ...comparar(declarado.pastas, publicado.pastas, ['pasta_sobrando', 'pasta_faltando', 'pasta_com_acesso_diferente']),
  ];
}

function emMapa(lista, chave, valor) {
  if (!Array.isArray(lista)) throw new Error('a Supabase devolveu uma lista em formato inesperado');
  return new Map(
    lista.map((item) => {
      if (typeof item?.[chave] !== 'string' || typeof item?.[valor] !== 'boolean') {
        throw new Error('a Supabase devolveu um item em formato inesperado');
      }
      return [item[chave], item[valor]];
    }),
  );
}

export async function lerPublicado({ ref, token, buscar = fetch, endereco = ENDERECO_DA_GESTAO }) {
  if (!PROJETOS_DA_CENTRAL.includes(ref)) throw new Error('o conferidor só lê os projetos da Central');
  if ((token ?? '').trim() === '') throw new Error('SUPABASE_ACCESS_TOKEN vazio');
  const ler = async (caminho, oQue) => {
    const resposta = await buscar(`${endereco}/v1/projects/${ref}/${caminho}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });
    if (!resposta.ok) throw new Error(`não consegui ler ${oQue} (HTTP ${resposta.status})`);
    return resposta.json();
  };
  return {
    funcoes: emMapa(await ler('functions', 'as funções'), 'slug', 'verify_jwt'),
    pastas: emMapa(await ler('storage/buckets', 'as pastas de arquivos'), 'id', 'public'),
  };
}

export function totaisPorTipo(diferencas) {
  return Object.entries(TIPOS_DE_DIFERENCA).flatMap(([tipo, texto]) => {
    const total = diferencas.filter((diferenca) => diferenca.tipo === tipo).length;
    return total === 0 ? [] : [`${total} ${texto}`];
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const declarado = declaradoNoRepositorio(raiz);
    const publicado = await lerPublicado({
      ref: (process.env.SUPABASE_PROJECT_REF ?? '').trim(),
      token: process.env.SUPABASE_ACCESS_TOKEN,
    });
    const diferencas = compararPublicado(declarado, publicado);
    if (diferencas.length > 0) {
      for (const linha of totaisPorTipo(diferencas)) console.error(`diferença: ${linha}`);
      if (process.env.GITHUB_ACTIONS === 'true') {
        console.error('Os nomes não aparecem aqui. Para ver, rode o mesmo comando no seu computador.');
      } else {
        for (const { tipo, nome } of diferencas) console.error(`- ${nome}: ${TIPOS_DE_DIFERENCA[tipo]}`);
      }
      anotarNoResumo(`publicado x repositório: ${diferencas.length} diferença(s)`);
      process.exit(1);
    }
    const resumo = `${publicado.funcoes.size} função(ões) e ${publicado.pastas.size} pasta(s) de arquivos iguais ao repositório`;
    anotarNoResumo(`publicado x repositório: ${resumo}`);
    console.log(`ok: ${resumo}.`);
  } catch (erro) {
    console.error(`ERRO: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`);
    anotarNoResumo('publicado x repositório: a conferência não terminou');
    process.exit(2);
  }
}
