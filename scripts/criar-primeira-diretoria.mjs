import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJETO_DE_PRODUCAO, resolverDestinoDasMigrations } from './aplicar-migrations-nucleo.mjs';
import { criarExecutorDeSql } from './importacao-app-atual/psql.mjs';
import { cabecalhosDaApi } from './semear-homologacao.mjs';
import { urlDoProjeto } from './projetos-da-central.mjs';
import { anotarNoResumo } from './anotar-no-resumo.mjs';

export const PAPEL_DA_PRIMEIRA_DIRETORIA = 'diretoria';
export const MENSAGEM_DE_SUCESSO = 'diretoria criada';
export const TAMANHO_MAXIMO_DO_NOME = 120;

const FORMATO_DO_EMAIL = /^[^@\s'"\\]+@[^@\s'"\\]+\.[^@\s'"\\]+$/;
const CARACTERE_DE_CONTROLE = /[\p{Cc}]/u;
const FORMATO_DO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL_JA_CADASTRADO = new Set(['email_exists', 'user_already_exists']);

const recusar = (erro) => ({ ok: false, erro });

const literal = (texto) => `'${texto.replaceAll("'", "''")}'`;

export function validarPedido({ email, nome }) {
  const emailLimpo = (email ?? '').trim().toLowerCase();
  const nomeLimpo = (nome ?? '').trim();
  if (!FORMATO_DO_EMAIL.test(emailLimpo)) return recusar('o e-mail informado não é válido.');
  if (nomeLimpo === '' || nomeLimpo.length > TAMANHO_MAXIMO_DO_NOME || CARACTERE_DE_CONTROLE.test(nomeLimpo)) {
    return recusar(`o nome precisa ter de 1 a ${TAMANHO_MAXIMO_DO_NOME} caracteres, sem quebra de linha.`);
  }
  return { ok: true, email: emailLimpo, nome: nomeLimpo };
}

export function sqlDaConferencia(email) {
  return `SET TRANSACTION READ ONLY;
SELECT (SELECT count(*) FROM central.equipe_maxima WHERE papel = '${PAPEL_DA_PRIMEIRA_DIRETORIA}' AND ativo)
  || ',' || (SELECT count(*) FROM central.usuario WHERE lower(email) = lower(${literal(email)}));`;
}

export function sqlDaGravacao({ usuarioId, nome, email }) {
  if (!FORMATO_DO_ID.test(usuarioId)) throw new Error('id da conta inválido');
  return `SELECT pg_advisory_xact_lock(hashtext('central.primeira_diretoria'));
DO $primeira$
BEGIN
  IF EXISTS (SELECT 1 FROM central.equipe_maxima WHERE papel = '${PAPEL_DA_PRIMEIRA_DIRETORIA}' AND ativo) THEN
    RAISE EXCEPTION 'central.primeira_diretoria: já existe diretoria ativa' USING ERRCODE = 'unique_violation';
  END IF;
END
$primeira$;
SELECT set_config('central.autor_id', '${usuarioId}', true);
SELECT set_config('central.via', 'api', true);
INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio)
VALUES ('${usuarioId}', ${literal(nome)}, ${literal(email)}, 'maxima', true);
INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id)
VALUES (gen_random_uuid(), '${usuarioId}', '${PAPEL_DA_PRIMEIRA_DIRETORIA}', NULL);`;
}

function lerConferencia(saida) {
  const [diretorias, contas] = saida.split(',').map(Number);
  if (!Number.isInteger(diretorias) || !Number.isInteger(contas)) return null;
  return { diretorias, contas };
}

async function lerJson(resposta) {
  try {
    return JSON.parse(await resposta.text());
  } catch {
    return null;
  }
}

async function criarConta(apiUrl, chave, email, buscar) {
  const resposta = await buscar(`${apiUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { ...cabecalhosDaApi(chave), 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, email_confirm: true }),
  });
  const corpo = await lerJson(resposta);
  if (resposta.ok && typeof corpo?.id === 'string' && FORMATO_DO_ID.test(corpo.id)) return { ok: true, id: corpo.id };
  const codigo = corpo?.error_code ?? corpo?.code;
  if (EMAIL_JA_CADASTRADO.has(codigo)) return recusar('o e-mail já tem conta no Auth da produção: nada foi criado.');
  return recusar(`o Auth recusou criar a conta (HTTP ${resposta.status}): nada foi criado.`);
}

async function desfazerConta(apiUrl, chave, usuarioId, buscar) {
  try {
    const resposta = await buscar(`${apiUrl}/auth/v1/admin/users/${usuarioId}`, {
      method: 'DELETE',
      headers: cabecalhosDaApi(chave),
    });
    await resposta.text();
    return resposta.ok;
  } catch {
    return false;
  }
}

async function pedirEmailDePrimeiroAcesso(apiUrl, chave, email, buscar) {
  try {
    const resposta = await buscar(`${apiUrl}/auth/v1/recover`, {
      method: 'POST',
      headers: { ...cabecalhosDaApi(chave), 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    await resposta.text();
    return resposta.ok;
  } catch {
    return false;
  }
}

export async function criarPrimeiraDiretoria({ url, ambiente = {}, email, nome, chave, executar, buscar = fetch }) {
  const destino = resolverDestinoDasMigrations(url ?? '', ambiente);
  if (!destino.ok) return recusar(`recusado: ${destino.erro}`);
  if (destino.ambiente !== 'producao') {
    return recusar('recusado: a primeira diretoria só é criada no projeto de produção da Central, pelo workflow da main.');
  }
  if (typeof chave !== 'string' || chave.trim() === '') return recusar('recusado: SUPABASE_SECRET_KEY não está definida.');
  const pedido = validarPedido({ email, nome });
  if (!pedido.ok) return recusar(`recusado: ${pedido.erro}`);

  const rodarSql = criarExecutorDeSql(destino.conexao, executar);
  const lida = rodarSql(sqlDaConferencia(pedido.email));
  const conferencia = lida.ok ? lerConferencia(lida.saida) : null;
  if (conferencia === null) return recusar('não consegui ler a equipe Máxima da produção: nada foi criado.');
  if (conferencia.diretorias > 0) {
    return recusar('recusado: já existe diretoria ativa na Central. Este workflow é de uso único; a equipe entra por convite.');
  }
  if (conferencia.contas > 0) return recusar('recusado: o e-mail já é de uma pessoa da Central: nada foi criado.');

  const apiUrl = urlDoProjeto(PROJETO_DE_PRODUCAO);
  const conta = await criarConta(apiUrl, chave, pedido.email, buscar);
  if (!conta.ok) return recusar(`recusado: ${conta.erro}`);

  const gravada = rodarSql(sqlDaGravacao({ usuarioId: conta.id, nome: pedido.nome, email: pedido.email }));
  if (!gravada.ok) {
    const desfeita = await desfazerConta(apiUrl, chave, conta.id, buscar);
    return recusar(
      desfeita
        ? 'a gravação na Central falhou e a conta do Auth foi desfeita: nada ficou criado.'
        : 'a gravação na Central falhou e a conta do Auth NÃO foi desfeita: apague-a no painel antes de rodar de novo.',
    );
  }

  const emailEnviado = await pedirEmailDePrimeiroAcesso(apiUrl, chave, pedido.email, buscar);
  return { ok: true, emailEnviado };
}

export function lerPedidoDoEvento(caminho, ler = readFileSync) {
  try {
    const entradas = JSON.parse(ler(caminho, 'utf8'))?.inputs ?? {};
    return {
      email: typeof entradas.email === 'string' ? entradas.email : undefined,
      nome: typeof entradas.nome === 'string' ? entradas.nome : undefined,
    };
  } catch {
    return { email: undefined, nome: undefined };
  }
}

export function linhasDeMascara({ email, nome }) {
  return [email, email?.trim(), email?.trim().toLowerCase(), nome, nome?.trim()]
    .filter((valor) => typeof valor === 'string' && valor !== '' && !/[\r\n]/.test(valor))
    .filter((valor, indice, todos) => todos.indexOf(valor) === indice)
    .map((valor) => `::add-mask::${valor}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pedido = lerPedidoDoEvento(process.env.GITHUB_EVENT_PATH ?? '');
  for (const linha of linhasDeMascara(pedido)) console.log(linha);
  const resultado = await criarPrimeiraDiretoria({
    url: process.env.BANCO_URL,
    ambiente: process.env,
    email: pedido.email,
    nome: pedido.nome,
    chave: process.env.SUPABASE_SECRET_KEY,
  });
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    anotarNoResumo(`primeira diretoria: ${resultado.erro}`);
    process.exit(1);
  }
  console.log(`ok: ${MENSAGEM_DE_SUCESSO}.`);
  anotarNoResumo(`primeira diretoria: ${MENSAGEM_DE_SUCESSO}`);
  if (!resultado.emailEnviado) {
    const aviso =
      'o e-mail de primeiro acesso não saiu: a pessoa abre a Central, toca em "Esqueci a senha" e informa o e-mail.';
    console.log(`::warning::${aviso}`);
    anotarNoResumo(aviso);
  }
}
