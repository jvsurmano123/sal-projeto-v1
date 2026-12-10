import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const URL_LOCAL_PADRAO = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const PORTA_LOCAL_PADRAO = 54322;

export function urlDoBancoLocal(ambiente) {
  const deslocamento = ambiente.CENTRAL_BANCO_DESLOCAMENTO ?? '';
  if (!/^\d{1,4}$/.test(deslocamento)) return URL_LOCAL_PADRAO;
  return `postgresql://postgres:postgres@127.0.0.1:${PORTA_LOCAL_PADRAO + Number(deslocamento)}/postgres`;
}
export const ARQUIVO_DO_SEED = 'supabase/seed/fazenda_tipica.sql';
export const SENHA_LOCAL_DO_SEED = 'semente-local-207';
export const USUARIOS_DO_SEED = [
  { email: 'admin@serradourada.test', perfil: 'admin' },
  { email: 'gerente@serradourada.test', perfil: 'gerente' },
  { email: 'gerente-sem-pbc@serradourada.test', perfil: 'gerente' },
  { email: 'capataz@serradourada.test', perfil: 'capataz' },
  { email: 'vaqueiro@serradourada.test', perfil: 'vaqueiro' },
  { email: 'suplementador@serradourada.test', perfil: 'suplementador' },
  { email: 'leitura@serradourada.test', perfil: 'leitura' },
  { email: 'consultor@maxima.test', perfil: 'consultor_responsavel' },
  { email: 'consultora-b@maxima.test', perfil: 'consultor_responsavel' },
  { email: 'gestor@maxima.test', perfil: 'gestor_regiao' },
  { email: 'diretoria-tecnica@maxima.test', perfil: 'diretoria_tecnica' },
];

const HOSTS_LOCAIS = new Set(['localhost', '127.0.0.1', '[::1]']);
const PARAMETROS_QUE_TROCAM_O_HOST = ['host', 'hostaddr', 'service'];

const AUTORIDADE_AMBIGUA = /@.*@|,/;

const autoridadeDe = (url) => url.slice(url.indexOf('//') + 2).split(/[/?#]/)[0];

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
  if (AUTORIDADE_AMBIGUA.test(autoridadeDe(url))) {
    return { ok: false, erro: 'BANCO_URL não pode ter mais de um @ nem lista de hosts com vírgula.' };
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
  let banco;
  try {
    banco = decodeURIComponent(endereco.pathname.slice(1)) || 'postgres';
  } catch {
    return { ok: false, erro: 'o nome do banco não é válido.' };
  }
  if (!/^[A-Za-z0-9_]+$/.test(banco)) {
    return { ok: false, erro: 'o nome do banco só pode ter letras, números e _.' };
  }
  const conexao = {
    host: endereco.hostname.replace(/^\[(.*)\]$/, '$1'),
    porta: endereco.port || '5432',
    usuario: decodeURIComponent(endereco.username) || 'postgres',
    senha: decodeURIComponent(endereco.password),
    banco,
  };
  return { ok: true, destino: `${endereco.hostname}:${conexao.porta}/${conexao.banco}`, conexao };
}

const ambienteDoPsql = (senha) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('PG'))),
  PGPASSWORD: senha,
});

const argumentosDoPsql = ({ host, porta, usuario, banco }) => [
  '-h',
  host,
  '-p',
  porta,
  '-U',
  usuario,
  '-d',
  banco,
  '-X',
  '-q',
  '-v',
  'ON_ERROR_STOP=1',
  '-1',
  '-f',
  '-',
];

const comandoDoPsql = (conexao, executar) =>
  executar('psql', ['--version'], { stdio: 'ignore' }).status === 0
    ? ['psql', argumentosDoPsql(conexao)]
    : [
        'docker',
        ['run', '--rm', '-i', '--network', 'host', '-e', 'PGPASSWORD', 'postgres:17', 'psql', ...argumentosDoPsql(conexao)],
      ];

export function semear(url, raiz, executar = spawnSync, arquivo = ARQUIVO_DO_SEED) {
  const validacao = validarUrlLocal(url);
  if (!validacao.ok) return { ok: false, erro: `recusado: ${validacao.erro}` };
  const [programa, argumentos] = comandoDoPsql(validacao.conexao, executar);
  const execucao = executar(programa, argumentos, {
    input: readFileSync(join(raiz, arquivo), 'utf8'),
    env: ambienteDoPsql(validacao.conexao.senha),
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (execucao.status !== 0) return { ok: false, erro: `o ${programa} falhou ao semear ${validacao.destino}.` };
  return { ok: true, destino: validacao.destino };
}

function validarApiLocal(url) {
  let endereco;
  try {
    endereco = new URL(url);
  } catch {
    return { ok: false, erro: 'API_URL não é uma URL válida.' };
  }
  if (endereco.protocol !== 'http:' || !HOSTS_LOCAIS.has(endereco.hostname)) {
    return { ok: false, erro: `"${url}" não é o Auth local: o login de conferência só roda em http:// com localhost, 127.0.0.1 ou [::1] (ENG-082).` };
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
    const resultado = semear(process.env.BANCO_URL || urlDoBancoLocal(process.env), raiz);
    sair(resultado, `ok: fazenda típica recriada em ${resultado.destino}`);
    console.log(`usuários (senha local "${SENHA_LOCAL_DO_SEED}"):`);
    USUARIOS_DO_SEED.forEach(({ email, perfil }) => console.log(`  ${perfil.padEnd(22)} ${email}`));
  }
}
