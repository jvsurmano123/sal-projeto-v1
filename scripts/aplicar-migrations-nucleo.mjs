import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { URL_LOCAL_PADRAO, validarUrlLocal } from './semear-banco.mjs';
import { lerServidorRemoto } from './importacao-app-atual/destino.mjs';
import { criarExecutorDeSql } from './importacao-app-atual/psql.mjs';
import { migrationsForaDosPermitidos } from './classificar-comandos.mjs';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import {
  PROJETO_DE_HOMOLOGACAO,
  PROJETO_DE_PRODUCAO,
  PROJETOS_DO_APP_ANTIGO,
  motivoDoAppAntigo,
} from './projetos-da-central.mjs';

export { PROJETO_DE_HOMOLOGACAO, PROJETO_DE_PRODUCAO, PROJETOS_DO_APP_ANTIGO, motivoDoAppAntigo };

export const PASTA_DAS_MIGRATIONS = 'supabase/migrations';
export const MIGRATION_DO_NUCLEO = /^(\d{14})_((?:central|migracao)_[a-z0-9_]+)\.sql$/;
export const EXECUCAO_DO_PIPELINE = /^https:\/\/github\.com\/jvsurmano123\/sal-projeto-v1\/actions\/runs\/\d+$/;
export const RAMO_DE_PRODUCAO = 'refs/heads/main';
export const MODOS = ['plano', 'aplicar'];
export const APROVACAO_DE_DESTRUTIVAS = 'MIGRATIONS_DESTRUTIVAS_APROVADAS';

const recusar = (erro) => ({ ok: false, erro });

export function migrationsDoNucleo(arquivos) {
  return arquivos
    .map((arquivo) => ({ arquivo, partes: MIGRATION_DO_NUCLEO.exec(arquivo) }))
    .filter(({ partes }) => partes !== null)
    .map(({ arquivo, partes }) => ({ arquivo, versao: partes[1], nome: partes[2] }))
    .sort((a, b) => a.versao.localeCompare(b.versao));
}

export function planejarMigrations(doNucleo, versoesAplicadas) {
  const aplicadas = new Set(versoesAplicadas);
  const jaNoBanco = doNucleo.filter((migracao) => aplicadas.has(migracao.versao));
  const pendentes = doNucleo.filter((migracao) => !aplicadas.has(migracao.versao));
  const ultima = jaNoBanco.at(-1);
  const foraDeOrdem = ultima === undefined ? [] : pendentes.filter((migracao) => migracao.versao < ultima.versao);
  if (foraDeOrdem.length > 0) {
    return recusar(
      `migration mais antiga que a última aplicada (${ultima.arquivo}): ${foraDeOrdem.map((m) => m.arquivo).join(', ')}. ` +
        'Migration é só para frente (ENG-070): crie uma nova com versão posterior.',
    );
  }
  return { ok: true, pendentes, jaNoBanco };
}

const recusaDoAppAntigo = (ref) => {
  const motivo = motivoDoAppAntigo(ref);
  return motivo === undefined ? undefined : recusar(motivo);
};

function destinoDeProducao(remoto, ambiente) {
  const doAppAntigo = recusaDoAppAntigo(remoto.ref);
  if (doAppAntigo !== undefined) return doAppAntigo;
  if (ambiente.SUPABASE_PROJECT_REF !== PROJETO_DE_PRODUCAO) {
    return recusar(`produção só com SUPABASE_PROJECT_REF no projeto de produção da Central (${PROJETO_DE_PRODUCAO}).`);
  }
  if (remoto.ref !== PROJETO_DE_PRODUCAO) {
    return recusar('MIGRATIONS_AMBIENTE=producao, mas a BANCO_URL não é o projeto de produção da Central.');
  }
  if (ambiente.GITHUB_ACTIONS !== 'true' || ambiente.GITHUB_REF !== RAMO_DE_PRODUCAO) {
    return recusar('produção só pelo pipeline (D-731): o workflow da main, nunca à mão.');
  }
  if (!EXECUCAO_DO_PIPELINE.test(ambiente.MIGRATIONS_EXECUCAO ?? '')) {
    return recusar('produção só com MIGRATIONS_EXECUCAO apontando a execução aprovada do workflow.');
  }
  return {
    ok: true,
    ambiente: 'producao',
    destino: `projeto ${remoto.ref}`,
    conexao: remoto.conexao,
    execucao: ambiente.MIGRATIONS_EXECUCAO,
  };
}

function destinoDeHomologacao(remoto, ambiente) {
  const doAppAntigo = recusaDoAppAntigo(remoto.ref);
  if (doAppAntigo !== undefined) return doAppAntigo;
  if (ambiente.SUPABASE_PROJECT_REF !== PROJETO_DE_HOMOLOGACAO) {
    return recusar(
      `homologação só com SUPABASE_PROJECT_REF no projeto de homologação (${PROJETO_DE_HOMOLOGACAO}).`,
    );
  }
  if (remoto.ref !== PROJETO_DE_HOMOLOGACAO) {
    return recusar('a BANCO_URL não é o projeto de homologação da Central.');
  }
  return { ok: true, ambiente: 'homologacao', destino: `projeto ${remoto.ref}`, conexao: remoto.conexao };
}

export function resolverDestinoDasMigrations(url, ambiente = {}) {
  const local = validarUrlLocal(url);
  if (local.ok) return { ok: true, ambiente: 'local', destino: local.destino, conexao: local.conexao };

  const remoto = lerServidorRemoto(url);
  if (!remoto.ok) return remoto;
  if (ambiente.MIGRATIONS_AMBIENTE === 'producao') return destinoDeProducao(remoto, ambiente);
  if (ambiente.MIGRATIONS_AMBIENTE === 'homologacao') return destinoDeHomologacao(remoto, ambiente);
  return recusar(
    'o banco não é local: informe MIGRATIONS_AMBIENTE=homologacao, ou rode o workflow de publicação aprovado pelo dono.',
  );
}

export const CONSULTA_DO_HISTORICO = `SET TRANSACTION READ ONLY;
SELECT to_regclass('supabase_migrations.schema_migrations') IS NOT NULL;`;

export const CONSULTA_DAS_VERSOES = `SET TRANSACTION READ ONLY;
SELECT coalesce(string_agg(version, ',' ORDER BY version), '') FROM supabase_migrations.schema_migrations;`;

export function sqlDaAplicacao(migracao, conteudo) {
  return `${conteudo}
;
CREATE SCHEMA IF NOT EXISTS supabase_migrations;
CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (version text NOT NULL PRIMARY KEY, statements text[], name text);
INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES ('${migracao.versao}', '${migracao.nome}');
`;
}

function lerVersoesAplicadas(rodarSql) {
  const historico = rodarSql(CONSULTA_DO_HISTORICO);
  if (!historico.ok) return recusar('não consegui ler o histórico de migrations do banco.');
  if (historico.saida !== 't') return { ok: true, versoes: [] };
  const versoes = rodarSql(CONSULTA_DAS_VERSOES);
  if (!versoes.ok) return recusar('não consegui ler as versões de supabase_migrations.schema_migrations.');
  return { ok: true, versoes: versoes.saida === '' ? [] : versoes.saida.split(',') };
}

function aplicarEmOrdem(pendentes, raiz, rodarSql) {
  const aplicadas = [];
  for (const migracao of pendentes) {
    const conteudo = readFileSync(join(raiz, PASTA_DAS_MIGRATIONS, migracao.arquivo), 'utf8');
    if (!rodarSql(sqlDaAplicacao(migracao, conteudo)).ok) {
      return {
        ok: false,
        erro: `${migracao.arquivo} falhou e foi desfeita inteira; as anteriores ficaram aplicadas.`,
        aplicadas,
      };
    }
    aplicadas.push(migracao);
  }
  return { ok: true, aplicadas };
}

export function rodarMigrationsDoNucleo({ url, ambiente = {}, modo = 'plano', raiz, executar }) {
  if (!MODOS.includes(modo)) return recusar(`modo "${modo}" desconhecido: use plano ou aplicar.`);
  const destino = resolverDestinoDasMigrations(url, ambiente);
  if (!destino.ok) return recusar(`recusado: ${destino.erro}`);
  const rodarSql = criarExecutorDeSql(destino.conexao, executar);

  const lidas = lerVersoesAplicadas(rodarSql);
  if (!lidas.ok) return lidas;
  const plano = planejarMigrations(migrationsDoNucleo(readdirSync(join(raiz, PASTA_DAS_MIGRATIONS))), lidas.versoes);
  if (!plano.ok) return plano;

  const base = { ambiente: destino.ambiente, destino: destino.destino, modo, pendentes: plano.pendentes };
  if (modo === 'plano') return { ok: true, ...base, aplicadas: [] };

  if (destino.ambiente !== 'local' && ambiente[APROVACAO_DE_DESTRUTIVAS] !== 'true') {
    const foraDosPermitidos = migrationsForaDosPermitidos(plano.pendentes, raiz, PASTA_DAS_MIGRATIONS);
    if (foraDosPermitidos.length > 0) {
      return recusar(
        `há migration com comando fora da lista de permitidos (${foraDosPermitidos
          .map((m) => m.arquivo)
          .join(', ')}): só segue com a aprovação do dono no environment producao-destrutiva (D-998).`,
      );
    }
  }

  const resultado = aplicarEmOrdem(plano.pendentes, raiz, rodarSql);
  return { ...base, ...resultado };
}

function modoDosArgumentos(argumentos) {
  if (argumentos.includes('--aplicar')) return 'aplicar';
  return 'plano';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const resultado = rodarMigrationsDoNucleo({
    url: process.env.BANCO_URL || URL_LOCAL_PADRAO,
    ambiente: process.env,
    modo: modoDosArgumentos(process.argv.slice(2)),
    raiz: resolve(dirname(fileURLToPath(import.meta.url)), '..'),
  });
  for (const migracao of resultado.aplicadas ?? []) console.log(`aplicada: ${migracao.arquivo}`);
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    anotarNoResumo(`migrations (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): falhou`);
    process.exit(1);
  }
  console.log(`ok: ${resultado.modo} das migrations do núcleo (${resultado.ambiente}, ${resultado.destino})`);
  if (resultado.modo === 'plano') {
    for (const migracao of resultado.pendentes) console.log(`pendente: ${migracao.arquivo}`);
  }
  const total =
    resultado.modo === 'plano'
      ? `${resultado.pendentes.length} migration(s) pendente(s); nada foi gravado`
      : `${resultado.aplicadas.length} migration(s) aplicada(s)`;
  console.log(`${total}.`);
  anotarNoResumo(`migrations (${resultado.ambiente}): ${total}`);
}
