import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOMOLOGACAO_REF = 'znbkwjirbxcnujlgzkfa';
export const REFS_RECUSADOS = ['ayilvxvjutisbaukhmyw', 'vyqhrmmhimrrmdufnzdn', 'omnbwnwskhckqgekqidx'];
export const SEMENTE = 'supabase/seed/homologacao.sql';
export const URL_LOCAL_PADRAO = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const PORTA_LOCAL_PADRAO = 54322;

const HOSTS_LOCAIS = new Set(['localhost', '127.0.0.1', '[::1]']);
const CHAVE_DE_SERVICO = 'service_role';

export function urlDoBancoLocal(ambiente) {
  const deslocamento = ambiente.CENTRAL_BANCO_DESLOCAMENTO ?? '';
  if (!/^\d{1,4}$/.test(deslocamento)) return URL_LOCAL_PADRAO;
  return `postgresql://postgres:postgres@127.0.0.1:${PORTA_LOCAL_PADRAO + Number(deslocamento)}/postgres`;
}

function refDaUrl(url) {
  try {
    const endereco = new URL(url);
    if (HOSTS_LOCAIS.has(endereco.hostname)) return { local: true, ref: null };
    const partes = endereco.hostname.split('.');
    if (partes.length === 4 && partes[0] === 'db' && partes[2] === 'supabase' && partes[3] === 'co') {
      return { local: false, ref: partes[1] ?? '' };
    }
    if (partes.length === 3 && partes[1] === 'supabase' && partes[2] === 'co') {
      return { local: false, ref: partes[0] ?? '' };
    }
    if (endereco.hostname.endsWith('.pooler.supabase.com')) {
      const [usuario, ref] = decodeURIComponent(endereco.username).split('.');
      return { local: false, ref: usuario === 'postgres' && ref !== undefined ? ref : '' };
    }
    return { local: false, ref: '' };
  } catch {
    return null;
  }
}

export function validarDestino(url) {
  const alvo = refDaUrl(url);
  if (alvo === null) return { ok: false, erro: 'a URL do banco não é válida.' };
  const endereco = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(endereco.protocol)) {
    return { ok: false, erro: 'a URL do banco precisa começar com postgresql://.' };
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
  if (alvo.local) return { ok: true, destino: 'local' };
  if (REFS_RECUSADOS.includes(alvo.ref)) {
    return { ok: false, erro: `"${alvo.ref}" nunca recebe semente: a produção e o app antigo ficam fora.` };
  }
  if (alvo.ref !== HOMOLOGACAO_REF) {
    return { ok: false, erro: `"${alvo.ref || endereco.hostname}" não é a homologação (${HOMOLOGACAO_REF}) nem um banco local.` };
  }
  return { ok: true, destino: HOMOLOGACAO_REF };
}

export function validarApiDaSemente(apiUrl, destino) {
  let endereco;
  try {
    endereco = new URL(apiUrl);
  } catch {
    return { ok: false, erro: 'API_URL não é uma URL válida.' };
  }
  const alvo = refDaUrl(apiUrl);
  if (destino === 'local') {
    if (endereco.protocol !== 'http:' || !HOSTS_LOCAIS.has(endereco.hostname)) {
      return { ok: false, erro: 'com banco local, API_URL precisa ser o Auth local em http://localhost ou 127.0.0.1.' };
    }
    return { ok: true };
  }
  if (endereco.protocol !== 'https:' || alvo?.ref !== destino) {
    return { ok: false, erro: `a API_URL precisa ser https://${destino}.supabase.co.` };
  }
  return { ok: true };
}

export function validarChaveSecreta(chave) {
  if (typeof chave !== 'string' || chave.trim() === '') {
    return { ok: false, erro: 'SUPABASE_SECRET_KEY não está definida: a semente cria as contas pela API de administração.' };
  }
  const partes = chave.split('.');
  if (partes.length === 3) {
    try {
      const carga = JSON.parse(Buffer.from(partes[1] ?? '', 'base64url').toString('utf8'));
      if (carga?.role !== CHAVE_DE_SERVICO) {
        return { ok: false, erro: 'SUPABASE_SECRET_KEY não é a chave de serviço: a semente precisa dela para criar as contas.' };
      }
    } catch {
      return { ok: false, erro: 'SUPABASE_SECRET_KEY não é uma chave legível.' };
    }
  }
  return { ok: true };
}

export function validarSenha(senha) {
  if (typeof senha !== 'string' || senha.trim().length < 12) {
    return { ok: false, erro: 'HOMOLOGACAO_SENHA_CONTAS precisa existir e ter pelo menos 12 caracteres; o valor nunca é exibido.' };
  }
  return { ok: true };
}

export const CONTAGENS = [
  'cliente',
  'fazenda',
  'regiao',
  'retiro',
  'pasto',
  'pasto_parametro',
  'lote',
  'lote_composicao',
  'suplemento',
  'insumo_fazenda',
  'estoque_saldo',
  'usuario_fazenda',
  'vinculo_fazenda',
  'equipe_maxima',
  'usuario',
];

export const SQL_DAS_CONTAGENS = `SELECT json_build_object(${CONTAGENS.map((tabela) => `'${tabela}', (SELECT count(*) FROM central.${tabela})`).join(', ')})::text`;

const ambienteDoPsql = (senha) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('PG'))),
  PGPASSWORD: senha,
});

export function conectar(url) {
  const endereco = new URL(url);
  return {
    host: endereco.hostname.replace(/^\[(.*)\]$/, '$1'),
    porta: endereco.port || '5432',
    usuario: decodeURIComponent(endereco.username) || 'postgres',
    senha: decodeURIComponent(endereco.password),
    banco: decodeURIComponent(endereco.pathname.slice(1)) || 'postgres',
  };
}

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
  '-t',
  '-A',
  '-v',
  'ON_ERROR_STOP=1',
];

export function executarSql(url, sql, executar = spawnSync) {
  const conexao = conectar(url);
  const execucao = executar('psql', [...argumentosDoPsql(conexao), '-1', '-f', '-'], {
    input: sql,
    env: ambienteDoPsql(conexao.senha),
    stdio: ['pipe', 'pipe', 'inherit'],
    encoding: 'utf8',
  });
  if (execucao.error !== undefined) {
    return { ok: false, erro: 'o psql não está disponível nesta máquina.' };
  }
  if (execucao.status !== 0) return { ok: false, erro: `o psql falhou ao semear ${conexao.host}:${conexao.porta}/${conexao.banco}.` };
  return { ok: true, saida: String(execucao.stdout ?? '').trim() };
}

export function lerContagens(url, executar = spawnSync) {
  const resultado = executarSql(url, `${SQL_DAS_CONTAGENS};\n`, executar);
  if (!resultado.ok) return resultado;
  const linha = resultado.saida.split('\n').filter((texto) => texto.trim() !== '').at(-1) ?? '';
  try {
    return { ok: true, contagens: JSON.parse(linha) };
  } catch {
    return { ok: false, erro: 'não foi possível ler as contagens do banco.' };
  }
}

export function cabecalhosDaApi(chave) {
  return chave.split('.').length === 3 ? { apikey: chave, Authorization: `Bearer ${chave}` } : { apikey: chave };
}

async function criarUsuario(apiUrl, chave, pessoa, senha, buscar) {
  const resposta = await buscar(`${apiUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { ...cabecalhosDaApi(chave), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: pessoa.email,
      password: senha,
      email_confirm: true,
      user_metadata: { full_name: pessoa.nome },
    }),
  });
  return resposta;
}

export const PESSOAS = [
  ['diretoria@homologacao.test', 'Ana Beatriz Fontes'],
  ['diretoria-tecnica@homologacao.test', 'Beatriz Lopes Andrade'],
  ['gestor@homologacao.test', 'Sérgio Mendes Barros'],
  ['consultor@homologacao.test', 'Rafael Moreira Castro'],
  ['consultora@homologacao.test', 'Juliana Alves Pacheco'],
  ['suporte@homologacao.test', 'Larissa Nunes Correia'],
  ['dono@valedocerrado.test', 'Helena Prado Duarte'],
  ['gerente@valedocerrado.test', 'Marcos Vieira Lima'],
  ['capataz@valedocerrado.test', 'Joaquim Ferreira Rocha'],
  ['vaqueiro@valedocerrado.test', 'Valdir Souza Campos'],
  ['suplementador@valedocerrado.test', 'Antônio Batista Neves'],
  ['leitura@valedocerrado.test', 'Cláudia Ramos Teixeira'],
  ['dono@rioclaro.test', 'Wagner Ribeiro Machado'],
  ['gerente@rioclaro.test', 'Patrícia Gomes Farias'],
  ['capataz@rioclaro.test', 'Edson Pereira Braga'],
  ['vaqueiro@rioclaro.test', 'Gilberto Alves Santana'],
  ['dono@pedraalta.test', 'Otávio Lemos Barbosa'],
  ['gerente@pedraalta.test', 'Simone Cardoso Freitas'],
  ['capataz@pedraalta.test', 'Roberto Nunes Siqueira'],
];

export async function garantirContas(apiUrl, chave, senha, buscar = fetch) {
  const recusadas = [];
  for (const [email, nome] of PESSOAS) {
    const resposta = await criarUsuario(apiUrl, chave, { email, nome }, senha, buscar);
    if (resposta.ok) continue;
    const corpo = await resposta.text();
    const jaExiste = resposta.status === 422 && /email_exists|already/i.test(corpo);
    if (jaExiste) continue;
    recusadas.push(`${email} (${resposta.status}): ${corpo.slice(0, 160)}`);
  }
  if (recusadas.length > 0) {
    return { ok: false, erro: `a API de administração recusou ${recusadas.join('; ')}.` };
  }
  return { ok: true };
}

export const SQL_DAS_CONTAS = (emails) =>
  `SELECT coalesce(json_agg(json_build_object('email', email, 'id', id)), '[]'::json)::text FROM auth.users WHERE email IN (${emails
    .map((email) => `'${email.replaceAll("'", "''")}'`)
    .join(', ')});`;

export function idsDasContas(url, executar = spawnSync) {
  const resultado = executarSql(url, `${SQL_DAS_CONTAS(PESSOAS.map(([email]) => email))}\n`, executar);
  if (!resultado.ok) return resultado;
  const linha = resultado.saida.split('\n').filter((texto) => texto.trim() !== '').at(-1) ?? '';
  let contas;
  try {
    contas = JSON.parse(linha);
  } catch {
    return { ok: false, erro: 'não foi possível ler as contas criadas no Auth.' };
  }
  const faltando = PESSOAS.map(([email]) => email).filter(
    (email) => !contas.some((conta) => conta?.email === email),
  );
  if (faltando.length > 0) return { ok: false, erro: `o Auth não tem as contas: ${faltando.join(', ')}.` };
  return { ok: true, contas };
}

export function montarSemente(contas, corpoDoArquivo) {
  const linhas = contas
    .map(({ email, id }) => `  ('${email.replaceAll("'", "''")}', '${id}'::uuid)`)
    .join(',\n');
  return [
    'CREATE TEMP TABLE semente_conta (email text PRIMARY KEY, id uuid NOT NULL UNIQUE);',
    'INSERT INTO semente_conta (email, id) VALUES',
    linhas + ';',
    corpoDoArquivo,
  ].join('\n');
}

const sair = (resultado, mensagem) => {
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
  if (mensagem !== '') console.log(mensagem);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  const url = process.env.BANCO_URL || urlDoBancoLocal(process.env);
  const destino = validarDestino(url);
  sair(destino, '');

  if (process.argv.includes('--contagens')) {
    const contagem = lerContagens(url);
    sair(contagem, JSON.stringify(contagem.ok ? contagem.contagens : {}));
  } else {
    const api = validarApiDaSemente(process.env.API_URL ?? '', destino.destino);
    sair(api, '');
    sair(validarChaveSecreta(process.env.SUPABASE_SECRET_KEY ?? ''), '');
    sair(validarSenha(process.env.HOMOLOGACAO_SENHA_CONTAS ?? ''), '');
    sair(await garantirContas(process.env.API_URL, process.env.SUPABASE_SECRET_KEY, process.env.HOMOLOGACAO_SENHA_CONTAS), '');
    const contas = idsDasContas(url);
    sair(contas, '');
    const sql = montarSemente(contas.contas, readFileSync(join(raiz, SEMENTE), 'utf8'));
    sair(executarSql(url, sql), '');
    const contagem = lerContagens(url);
    sair(contagem, `ok: homologação semeada em ${destino.destino} · contagens ${JSON.stringify(contagem.ok ? contagem.contagens : {})}`);
  }
}
