import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const CRIACAO_PERMITIDA = /^CREATE (?:OR REPLACE )?(?:UNIQUE )?(?:TABLE|INDEX|VIEW|FUNCTION|POLICY)\b/;
export const CRIACAO_DE_ESTRUTURA = /^CREATE (?:OR REPLACE )?(?:CONSTRAINT )?(?:TRIGGER|SCHEMA|TYPE)\b/;
export const ESCRITA_DE_ENTRADA = /^(?:GRANT|REVOKE|INSERT|COMMENT ON)\b/;
export const ALTERACAO_PERMITIDA =
  /^ALTER TABLE "?[\w.]+"? (?:ADD COLUMN|ADD CONSTRAINT|ENABLE ROW LEVEL SECURITY|FORCE ROW LEVEL SECURITY|ALTER COLUMN "?\w+"? SET DEFAULT)\b/i;
export const UPSERT = /^INSERT\b[\s\S]*\bON CONFLICT\b[\s\S]*\bDO UPDATE\b/i;

const ALTER_TABLE = /^ALTER TABLE "?[\w.]+"? ([\s\S]+)$/i;
const ACAO_QUE_VIOLA_A_LISTA = [
  [/^DROP\b/, 'DROP remove o que já existe'],
  [/^UPDATE\b/, 'UPDATE altera dado existente'],
  [/^DELETE\b/, 'DELETE apaga dado existente'],
  [/^TRUNCATE\b/, 'TRUNCATE apaga dado existente'],
  [/^DO\b/, 'bloco DO roda código arbitrário'],
  [/\bRENAME\b/, 'RENAME troca nome existente'],
  [/^ALTER TABLE "?[\w.]+"? DROP COLUMN\b/i, 'DROP COLUMN remove coluna existente'],
  [/^ALTER TABLE "?[\w.]+"? DROP CONSTRAINT\b/i, 'DROP CONSTRAINT remove trava existente'],
  [/^ALTER TABLE "?[\w.]+"? ALTER COLUMN "?\w+"? TYPE\b/i, 'ALTER COLUMN TYPE troca o tipo de coluna existente'],
  [/^ALTER TABLE "?[\w.]+"? ALTER COLUMN "?\w+"? SET NOT NULL\b/i, 'SET NOT NULL aperta coluna que pode ter nulo'],
  [/DISABLE ROW LEVEL SECURITY\b/i, 'DISABLE ROW LEVEL SECURITY desliga o RLS'],
];

export function comandosDoSql(sql) {
  const comandos = [];
  let atual = '';
  let indice = 0;
  while (indice < sql.length) {
    const caractere = sql[indice];
    if (caractere === '-' && sql[indice + 1] === '-') {
      const fim = sql.indexOf('\n', indice);
      indice = fim === -1 ? sql.length : fim + 1;
      atual += ' ';
      continue;
    }
    if (caractere === '/' && sql[indice + 1] === '*') {
      const fim = sql.indexOf('*/', indice + 2);
      indice = fim === -1 ? sql.length : fim + 2;
      atual += ' ';
      continue;
    }
    if (caractere === "'") {
      const escapavel = stringEscapavel(sql, indice);
      let fim = indice + 1;
      while (fim < sql.length) {
        if (escapavel && sql[fim] === '\\') {
          fim += 2;
          continue;
        }
        if (sql[fim] === caractere && sql[fim + 1] === caractere) {
          fim += 2;
          continue;
        }
        if (sql[fim] === caractere) break;
        fim += 1;
      }
      atual += sql.slice(indice, fim + 1);
      indice = fim + 1;
      continue;
    }
    if (caractere === '"') {
      let fim = indice + 1;
      while (fim < sql.length) {
        if (sql[fim] === caractere && sql[fim + 1] === caractere) {
          fim += 2;
          continue;
        }
        if (sql[fim] === caractere) break;
        fim += 1;
      }
      atual += sql.slice(indice, fim + 1);
      indice = fim + 1;
      continue;
    }
    if (caractere === '$') {
      const abertura = /^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/.exec(sql.slice(indice));
      if (abertura !== null) {
        const fechamento = sql.indexOf(abertura[0], indice + abertura[0].length);
        const fim = fechamento === -1 ? sql.length : fechamento + abertura[0].length;
        atual += sql.slice(indice, fim);
        indice = fim;
        continue;
      }
    }
    if (caractere === ';') {
      const limpo = atual.trim();
      if (limpo !== '') comandos.push(limpo);
      atual = '';
      indice += 1;
      continue;
    }
    atual += caractere;
    indice += 1;
  }
  const restante = atual.trim();
  if (restante !== '') comandos.push(restante);
  return comandos;
}

export function rotuloDoComando(comando) {
  return comando.replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ').slice(0, 70);
}

const identidade = (nome) => nome.replace(/"/g, '').toLowerCase();

const stringEscapavel = (sql, indice) => {
  const anterior = sql[indice - 1];
  if (anterior !== 'e' && anterior !== 'E') return false;
  const antes = sql[indice - 2];
  return antes === undefined || !/[A-Za-z0-9_$]/.test(antes);
};

function leituraDaRemocao(comando) {
  const politica = /^DROP POLICY (?:IF EXISTS )?"?([\w]+)"? ON "?([\w.]+)"?/i.exec(comando);
  if (politica !== null) return { classe: 'policy', nome: identidade(politica[1]), tabela: identidade(politica[2]) };
  const gatilho = /^DROP TRIGGER (?:IF EXISTS )?"?([\w]+)"? ON "?([\w.]+)"?/i.exec(comando);
  if (gatilho !== null) return { classe: 'trigger', nome: identidade(gatilho[1]), tabela: identidade(gatilho[2]) };
  const cron = /\bSELECT cron\.unschedule\s*\(\s*'([^']*)'/i.exec(comando);
  if (cron !== null) return { classe: 'cron', nome: identidade(cron[1]), tabela: '' };
  return undefined;
}

function leituraDaCriacao(comando) {
  const politica = /^CREATE POLICY "?([\w]+)"? ON "?([\w.]+)"?/i.exec(comando);
  if (politica !== null) return { classe: 'policy', nome: identidade(politica[1]), tabela: identidade(politica[2]) };
  const gatilho = /^CREATE (?:OR REPLACE )?(?:CONSTRAINT )?TRIGGER "?([\w]+)"?[\s\S]*?\bON\s+"?([\w.]+)"?/i.exec(
    comando,
  );
  if (gatilho !== null) return { classe: 'trigger', nome: identidade(gatilho[1]), tabela: identidade(gatilho[2]) };
  const cron = /\bSELECT cron\.schedule\s*\(\s*'([^']*)'/i.exec(comando);
  if (cron !== null) return { classe: 'cron', nome: identidade(cron[1]), tabela: '' };
  return undefined;
}

function dividirAcoes(texto) {
  const acoes = [];
  let atual = '';
  let profundidade = 0;
  let aspas = '';
  for (let indice = 0; indice < texto.length; indice += 1) {
    const caractere = texto[indice];
    if (aspas !== '') {
      atual += caractere;
      if (caractere === aspas) aspas = '';
      continue;
    }
    if (caractere === "'" || caractere === '"') {
      aspas = caractere;
      atual += caractere;
      continue;
    }
    if (caractere === '(') profundidade += 1;
    if (caractere === ')') profundidade -= 1;
    if (caractere === ',' && profundidade === 0) {
      acoes.push(atual.trim());
      atual = '';
      continue;
    }
    atual += caractere;
  }
  if (atual.trim() !== '') acoes.push(atual.trim());
  return acoes;
}

function problemaDaColuna(acao) {
  const coluna = /^ALTER TABLE "?[\w.]+"? ADD COLUMN (?:IF NOT EXISTS )?([\s\S]+)$/i.exec(acao);
  if (coluna === null) return undefined;
  if (/\bNOT NULL\b/i.test(coluna[1]) && !/\bDEFAULT\b/i.test(coluna[1])) {
    return 'ADD COLUMN NOT NULL sem DEFAULT quebra a linha que já existe';
  }
  return undefined;
}

export function classificarComando(comando) {
  const limpo = comando.replace(/\s+/g, ' ').trim();
  const remocao = leituraDaRemocao(limpo);
  if (remocao !== undefined) return { tipo: 'remocao', ...remocao };
  if (/^DROP\b/i.test(limpo)) return { tipo: 'proibido', motivo: 'DROP remove o que já existe' };

  if (UPSERT.test(limpo)) {
    return { tipo: 'proibido', motivo: 'INSERT com ON CONFLICT ... DO UPDATE altera a linha que já existe' };
  }

  const criacao = leituraDaCriacao(limpo);
  if (criacao !== undefined) return { tipo: 'criacao', ...criacao };

  const alteracao = ALTER_TABLE.exec(limpo);
  if (alteracao !== null) {
    const acoes = dividirAcoes(alteracao[1]).map((acao) => `ALTER TABLE tabela ${acao}`);
    const violacao = acoes
      .map((acao) => ACAO_QUE_VIOLA_A_LISTA.find(([regra]) => regra.test(acao)))
      .find((achado) => achado !== undefined);
    if (violacao !== undefined) return { tipo: 'proibido', motivo: violacao[1] };
    const coluna = acoes.map(problemaDaColuna).find((motivo) => motivo !== undefined);
    if (coluna !== undefined) return { tipo: 'proibido', motivo: coluna };
    if (acoes.some((acao) => !ALTERACAO_PERMITIDA.test(acao))) {
      return { tipo: 'proibido', motivo: 'ALTER TABLE fora da lista de permitidos' };
    }
    return { tipo: 'permitido' };
  }

  const violacao = ACAO_QUE_VIOLA_A_LISTA.find(([regra]) => regra.test(limpo));
  if (violacao !== undefined) return { tipo: 'proibido', motivo: violacao[1] };

  if (
    CRIACAO_PERMITIDA.test(limpo) ||
    CRIACAO_DE_ESTRUTURA.test(limpo) ||
    ESCRITA_DE_ENTRADA.test(limpo) ||
    /^NOTIFY\b/i.test(limpo)
  ) {
    return { tipo: 'permitido' };
  }
  return { tipo: 'proibido', motivo: 'comando fora da lista de permitidos' };
}

export function comandosForaDosPermitidos(sql) {
  const remocoes = [];
  const criacoes = [];
  const proibidos = [];

  for (const comando of comandosDoSql(sql)) {
    const classificacao = classificarComando(comando);
    if (classificacao.tipo === 'proibido') proibidos.push({ comando, motivo: classificacao.motivo });
    if (classificacao.tipo === 'remocao') remocoes.push({ comando, ...classificacao });
    if (classificacao.tipo === 'criacao') criacoes.push({ comando, ...classificacao });
  }

  const semRecriacao = remocoes.filter(
    (remocao) =>
      !criacoes.some(
        (criacao) =>
          criacao.classe === remocao.classe &&
          criacao.nome === remocao.nome &&
          criacao.tabela === remocao.tabela,
      ),
  );

  return [
    ...proibidos,
    ...semRecriacao.map((remocao) => ({
      comando: remocao.comando,
      motivo: `DROP de ${remocao.classe} sem a recriação com o mesmo nome e na mesma tabela`,
    })),
  ].map((problema) => ({ rotulo: rotuloDoComando(problema.comando), motivo: problema.motivo }));
}

export function migrationsForaDosPermitidos(migrations, raiz, pasta) {
  return migrations.flatMap((migracao) => {
    const conteudo = readFileSync(join(raiz, pasta, migracao.arquivo), 'utf8');
    const proibidos = comandosForaDosPermitidos(conteudo);
    return proibidos.length === 0 ? [] : [{ arquivo: migracao.arquivo, proibidos }];
  });
}
