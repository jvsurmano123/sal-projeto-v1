import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerServidorRemoto } from './importacao-app-atual/destino.mjs';
import { criarExecutorDeSql } from './importacao-app-atual/psql.mjs';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import { PROJETOS_DA_CENTRAL, urlDoProjeto } from './projetos-da-central.mjs';

export const SEGREDO_DA_URL = 'central_url';
export const SEGREDO_DA_CHAVE = 'central_chave_secreta';

export const SEGREDOS_DO_VAULT = [
  { nome: SEGREDO_DA_URL, descricao: 'URL da API da Central que o pg_net chama' },
  { nome: SEGREDO_DA_CHAVE, descricao: 'Chave secreta que o pg_net manda na chamada da Edge Function' },
];

const recusar = (erro) => ({ ok: false, erro });

const escaparParaCopy = (valor) =>
  valor.replace(/\\/g, '\\\\').replace(/\t/g, '\\t').replace(/\n/g, '\\n').replace(/\r/g, '\\r');

export const SQLSTATE = /\bERROR:\s+([0-9A-Z]{5})\b/;

export function codigoDoErroDoBanco(erro) {
  return SQLSTATE.exec(erro ?? '')?.[1];
}

export function sqlDoVault({ url, chave }) {
  const valores = new Map([
    [SEGREDO_DA_URL, url],
    [SEGREDO_DA_CHAVE, chave],
  ]);
  const linhas = SEGREDOS_DO_VAULT.map(({ nome, descricao }) =>
    [nome, valores.get(nome), descricao].map(escaparParaCopy).join('\t'),
  );
  return `\\set VERBOSITY sqlstate
CREATE TEMP TABLE segredos_do_pipeline (nome text PRIMARY KEY, valor text NOT NULL, descricao text NOT NULL);
COPY segredos_do_pipeline (nome, valor, descricao) FROM STDIN;
${linhas.join('\n')}
\\.
SELECT vault.update_secret(s.id, e.valor, e.nome, e.descricao) FROM segredos_do_pipeline e JOIN vault.secrets s ON s.name = e.nome;
SELECT vault.create_secret(e.valor, e.nome, e.descricao) FROM segredos_do_pipeline e WHERE NOT EXISTS (SELECT 1 FROM vault.secrets s WHERE s.name = e.nome);
DROP TABLE segredos_do_pipeline;
`;
}

export function conferirEntrada(ref, ambiente = {}) {
  if (!PROJETOS_DA_CENTRAL.includes(ref)) {
    return recusar(`o Vault do pg_net só é gravado nos projetos da Central (${PROJETOS_DA_CENTRAL.join(', ')}).`);
  }
  const informado = (ambiente.SUPABASE_PROJECT_REF ?? '').trim();
  if (informado !== '' && informado !== ref) {
    return recusar('SUPABASE_PROJECT_REF não é o mesmo projeto da BANCO_URL.');
  }
  const chave = ambiente.SUPABASE_SECRET_KEY ?? '';
  if (chave.trim() === '') return recusar('SUPABASE_SECRET_KEY vazia: o Vault precisa da chave secreta do projeto.');
  return { ok: true, ref, url: urlDoProjeto(ref), chave };
}

export function gravarSegredosDoVault({ url, ambiente = {}, executar }) {
  const remoto = lerServidorRemoto(url);
  if (!remoto.ok) return remoto;
  const entrada = conferirEntrada(remoto.ref, ambiente);
  if (!entrada.ok) return entrada;

  const rodarSql = criarExecutorDeSql(remoto.conexao, executar);
  const resultado = rodarSql(sqlDoVault({ url: entrada.url, chave: entrada.chave }));
  if (!resultado.ok) {
    const codigo = codigoDoErroDoBanco(resultado.erro);
    const sufixo = codigo === undefined ? '' : ` (SQLSTATE ${codigo})`;
    return recusar(
      `não consegui gravar ${SEGREDOS_DO_VAULT.map((segredo) => segredo.nome).join(' e ')} no Vault${sufixo}.`,
    );
  }
  return { ok: true, url: entrada.url, segredos: SEGREDOS_DO_VAULT.map((segredo) => segredo.nome) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const resultado = gravarSegredosDoVault({ url: process.env.BANCO_URL ?? '', ambiente: process.env });
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    anotarNoResumo(`vault (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): falhou`);
    process.exit(1);
  }
  anotarNoResumo(
    `vault (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): ${resultado.segredos.length} segredo(s) do pg_net`,
  );
  console.log(`ok: ${resultado.segredos.length} segredo(s) do pg_net no Vault de ${resultado.url}`);
}
