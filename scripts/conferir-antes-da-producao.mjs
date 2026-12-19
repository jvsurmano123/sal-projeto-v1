import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import { resolverDestinoDasMigrations } from './aplicar-migrations-nucleo.mjs';
import { criarExecutorDeSql } from './importacao-app-atual/psql.mjs';
import { URL_LOCAL_PADRAO } from './semear-banco.mjs';

const SO_LEITURA = 'SET TRANSACTION READ ONLY;';

export const CONFERENCIAS = [
  {
    nome: 'km duplicado por visita',
    tabela: 'central.despesa_do_consultor',
    contagem: `SELECT count(*) FROM (
  SELECT visita_id FROM central.despesa_do_consultor
  WHERE categoria = 'km' AND situacao <> 'anulada'
  GROUP BY visita_id HAVING count(*) > 1
) AS duplicadas;`,
    motivo:
      'visita(s) com mais de uma despesa de km não anulada: o índice único de km por visita (#590) falharia. Anule as duplicadas antes de publicar.',
  },
  {
    nome: 'alertas publicados com vigência futura',
    tabela: 'central.padrao_versao',
    contagem: `SELECT count(*) FROM central.padrao_versao
WHERE tipo = 'alertas' AND estado = 'publicada' AND vigente_desde > current_date;`,
    motivo:
      'versão(ões) publicada(s) do padrão de alertas com vigência futura. Resolva antes de publicar.',
  },
];

export const sqlDaTabela = (tabela) => `${SO_LEITURA}\nSELECT to_regclass('${tabela}') IS NOT NULL;`;
export const sqlDaContagem = (contagem) => `${SO_LEITURA}\n${contagem}`;

function conferirUma(conferencia, rodarSql) {
  const tabela = rodarSql(sqlDaTabela(conferencia.tabela));
  if (!tabela.ok) return { nome: conferencia.nome, ok: false, erro: `não consegui ler se ${conferencia.tabela} existe.` };
  if (tabela.saida !== 't') return { nome: conferencia.nome, ok: true, contagem: 0, tabelaExiste: false };
  const contagem = rodarSql(sqlDaContagem(conferencia.contagem));
  const valor = Number.parseInt(contagem.saida, 10);
  if (!contagem.ok || !Number.isInteger(valor)) {
    return { nome: conferencia.nome, ok: false, erro: `a consulta "${conferencia.nome}" falhou.` };
  }
  if (valor > 0) return { nome: conferencia.nome, ok: false, contagem: valor, tabelaExiste: true, erro: `${valor} ${conferencia.motivo}` };
  return { nome: conferencia.nome, ok: true, contagem: 0, tabelaExiste: true };
}

export function conferirAntesDaProducao({ url, ambiente = {}, executar }) {
  const destino = resolverDestinoDasMigrations(url, ambiente);
  if (!destino.ok) return { ok: false, erro: `recusado: ${destino.erro}`, resultados: [] };
  const rodarSql = criarExecutorDeSql(destino.conexao, executar);
  const resultados = CONFERENCIAS.map((conferencia) => conferirUma(conferencia, rodarSql));
  return { ok: resultados.every((resultado) => resultado.ok), ambiente: destino.ambiente, resultados };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const resultado = conferirAntesDaProducao({ url: process.env.BANCO_URL || URL_LOCAL_PADRAO, ambiente: process.env });
  if (resultado.erro !== undefined) {
    console.error(`::error::${resultado.erro}`);
    anotarNoResumo('conferências antes da produção: recusadas');
    process.exit(1);
  }
  for (const item of resultado.resultados) {
    if (item.ok && item.tabelaExiste === false) console.log(`ok: ${item.nome}: a tabela ainda não existe (migration pendente).`);
    else if (item.ok) console.log(`ok: ${item.nome}: 0.`);
    else console.error(`::error::${item.nome}: ${item.erro}`);
  }
  anotarNoResumo(
    `conferências antes da produção (${resultado.ambiente}): ${resultado.ok ? 'passaram' : 'barraram a publicação'}`,
  );
  if (!resultado.ok) process.exit(1);
}
