import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const URL_LOCAL_PADRAO = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const ARQUIVO_DO_SEED = 'supabase/seed/fazenda_tipica.sql';
export const SENHA_LOCAL_DO_SEED = 'semente-local-207';
export const USUARIOS_DO_SEED = [
  { email: 'admin@serradourada.test', perfil: 'admin' },
  { email: 'gerente@serradourada.test', perfil: 'gerente' },
  { email: 'capataz@serradourada.test', perfil: 'capataz' },
  { email: 'vaqueiro@serradourada.test', perfil: 'vaqueiro' },
  { email: 'suplementador@serradourada.test', perfil: 'suplementador' },
  { email: 'leitura@serradourada.test', perfil: 'leitura' },
  { email: 'consultor@maxima.test', perfil: 'consultor_responsavel' },
];

const HOSTS_LOCAIS = new Set(['localhost', '127.0.0.1', '[::1]']);
const PARAMETROS_QUE_TROCAM_O_HOST = ['host', 'hostaddr', 'service'];

export function validarUrlLocal(url) {
  let endereco;
  try {
    endereco = new URL(url);
  } catch {
    return { ok: false, erro: 'BANCO_URL não é uma URL válida.' };
  }
  if (!['postgres:', 'postgresql:'].includes(endereco.protocol)) {
    return { ok: false, erro: 'BANCO_URL precisa começar com postgresql://.' };
  }
  if (PARAMETROS_QUE_TROCAM_O_HOST.some((nome) => endereco.searchParams.has(nome))) {
    return { ok: false, erro: 'BANCO_URL não pode trocar o servidor por parâmetro (host, hostaddr ou service).' };
  }
  if (!HOSTS_LOCAIS.has(endereco.hostname)) {
    return {
      ok: false,
      erro: `"${endereco.hostname || '(vazio)'}" não é um banco local: o seed só roda em localhost, 127.0.0.1 ou [::1] (ENG-082).`,
    };
  }
  return { ok: true, destino: `${endereco.hostname}:${endereco.port || '5432'}${endereco.pathname}` };
}

const ambienteSemPg = () => Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('PG')));

const temPsql = () => spawnSync('psql', ['--version'], { stdio: 'ignore' }).status === 0;

const comandoDoPsql = (url) => {
  const argumentos = [url, '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-1', '-f', '-'];
  return temPsql()
    ? ['psql', argumentos]
    : ['docker', ['run', '--rm', '-i', '--network', 'host', 'postgres:17', 'psql', ...argumentos]];
};

export function semear(url, raiz) {
  const validacao = validarUrlLocal(url);
  if (!validacao.ok) return { ok: false, erro: `recusado: ${validacao.erro}` };
  const [programa, argumentos] = comandoDoPsql(url);
  const execucao = spawnSync(programa, argumentos, {
    input: readFileSync(join(raiz, ARQUIVO_DO_SEED), 'utf8'),
    env: ambienteSemPg(),
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (execucao.status !== 0) return { ok: false, erro: `o ${programa} falhou ao semear ${validacao.destino}.` };
  return { ok: true, destino: validacao.destino };
}

export function validarApiLocal(url) {
  let endereco;
  try {
    endereco = new URL(url);
  } catch {
    return { ok: false, erro: 'API_URL não é uma URL válida.' };
  }
  if (endereco.protocol !== 'http:' || !HOSTS_LOCAIS.has(endereco.hostname)) {
    return { ok: false, erro: `"${url}" não é o Auth local: o login de conferência só roda em http://127.0.0.1 (ENG-082).` };
  }
  return { ok: true, destino: endereco.origin };
}

export async function conferirLogin(apiUrl, chaveAnonima, buscar = fetch) {
  const validacao = validarApiLocal(apiUrl);
  if (!validacao.ok) return { ok: false, erro: `recusado: ${validacao.erro}` };
  const recusados = [];
  for (const { email } of USUARIOS_DO_SEED) {
    const resposta = await buscar(`${validacao.destino}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: chaveAnonima, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: SENHA_LOCAL_DO_SEED }),
    });
    if (!resposta.ok) recusados.push(`${email} (${resposta.status})`);
  }
  if (recusados.length > 0) return { ok: false, erro: `o Auth local recusou: ${recusados.join(', ')}.` };
  return { ok: true, destino: validacao.destino };
}

const sair = (resultado, mensagem) => {
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
  console.log(mensagem);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--conferir-login')) {
    const resultado = await conferirLogin(process.env.API_URL ?? '', process.env.ANON_KEY ?? '');
    sair(resultado, `ok: os ${USUARIOS_DO_SEED.length} usuários do seed entram no Auth de ${resultado.destino}`);
  } else {
    const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
    const resultado = semear(process.env.BANCO_URL || URL_LOCAL_PADRAO, raiz);
    sair(resultado, `ok: fazenda típica recriada em ${resultado.destino}`);
    console.log(`usuários (senha local "${SENHA_LOCAL_DO_SEED}"):`);
    USUARIOS_DO_SEED.forEach(({ email, perfil }) => console.log(`  ${perfil.padEnd(22)} ${email}`));
  }
}
