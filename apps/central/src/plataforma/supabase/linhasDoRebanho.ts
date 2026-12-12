import { falha, sucesso, type Resultado } from '@central/dominio';
import { linhaDaComposicaoDaLinha, type LinhaDoLoteAtivo, type LocalDoLote, type LoteAtivo } from '@central/aplicacao';
import { converterTodas, LINHA_INVALIDA, type LinhaInvalida } from './respostaDaLeitura';

export { linhaDaComposicaoDaLinha, type LinhaDaComposicaoDoLote, type LinhaDoLoteAtivo } from '@central/aplicacao';

export const COLUNAS_DO_LOTE_ATIVO = `id, nome, local_tipo, local_id,
  lote_composicao (cabecas, peso_medio_kg, peso_estimado, categoria_animal (codigo))`;

function localDaLinha(linha: LinhaDoLoteAtivo): Resultado<LocalDoLote, LinhaInvalida> {
  if (linha.local_tipo === 'pasto') return sucesso({ tipo: 'pasto', pastoId: linha.local_id });
  if (linha.local_tipo === 'curral') return sucesso({ tipo: 'curral' });
  return falha(LINHA_INVALIDA);
}

export function loteAtivoDaLinha(linha: LinhaDoLoteAtivo): Resultado<LoteAtivo, LinhaInvalida> {
  const local = localDaLinha(linha);
  const composicao = converterTodas(linha.lote_composicao, linhaDaComposicaoDaLinha);
  if (!local.ok) return local;
  if (!composicao.ok) return composicao;
  return sucesso({ loteId: linha.id, nome: linha.nome, local: local.valor, composicao: composicao.valor });
}
