import type { ExecutorDoImportador } from '../importar-app-atual.mjs';
import type { Conexao } from './destino.mjs';

export function criarExecutorDeSql(
  conexao: Conexao,
  executar?: ExecutorDoImportador,
): (sql: string) => { ok: boolean; saida: string };
