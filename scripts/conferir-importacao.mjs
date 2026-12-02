import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { urlDoBancoLocal } from './semear-banco.mjs';
import { resolverDestino } from './importacao-app-atual/destino.mjs';
import { criarExecutorDeSql } from './importacao-app-atual/psql.mjs';
import { conferirImportacao, consultaDaConferencia } from './importacao-app-atual/conferir.mjs';
import { escreverRelatorio, montarPendencias } from './importacao-app-atual/relatorio.mjs';

export const RELATORIO_PADRAO = 'pendencias-da-importacao.md';

export function conferirImportacaoDoAppAtual({ url, ambiente = {}, executar = spawnSync, agora = new Date() }) {
  const destino = resolverDestino(url, ambiente);
  if (!destino.ok) return { ok: false, erro: `recusado: ${destino.erro}` };

  const leitura = criarExecutorDeSql(destino.conexao, executar)(consultaDaConferencia());
  if (!leitura.ok) return { ok: false, erro: `a leitura da importação falhou em ${destino.destino}.` };

  const lido = JSON.parse(leitura.saida);
  const conferencias = conferirImportacao(lido);
  const pendencias = montarPendencias(lido);
  const relatorio = escreverRelatorio({ conferencias, pendencias, ambiente: destino.ambiente, agora });
  const falhas = conferencias.filter((conferencia) => !conferencia.ok).map((conferencia) => conferencia.codigo);
  return {
    ok: falhas.length === 0,
    erro: falhas.length === 0 ? undefined : `conferência falhou: ${falhas.join(', ')}`,
    ambiente: destino.ambiente,
    destino: destino.destino,
    conferencias,
    pendencias: { total: pendencias.total, fazendas: pendencias.fazendas.length },
    relatorio,
  };
}

const arquivoDoRelatorio = (argumentos) => {
  const posicao = argumentos.indexOf('--relatorio');
  return posicao >= 0 && argumentos[posicao + 1] ? argumentos[posicao + 1] : RELATORIO_PADRAO;
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const resultado = conferirImportacaoDoAppAtual({ url: process.env.BANCO_URL || urlDoBancoLocal(process.env), ambiente: process.env });
  if (!resultado.conferencias) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
  const arquivo = arquivoDoRelatorio(process.argv.slice(2));
  writeFileSync(arquivo, resultado.relatorio);
  resultado.conferencias.forEach((conferencia) =>
    console.log(
      `${conferencia.ok ? 'ok    ' : 'FALHOU'} · ${conferencia.codigo} · ${conferencia.nome}: ${conferencia.detalhe}`,
    ),
  );
  console.log(
    `pendências: ${resultado.pendencias.total} em ${resultado.pendencias.fazendas} fazendas` +
      ` (${resultado.ambiente}, ${resultado.destino}) · relatório em ${arquivo}`,
  );
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
}
