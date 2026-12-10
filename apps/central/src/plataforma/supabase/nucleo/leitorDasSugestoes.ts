import type { DadosDaTela, DadosDasSugestoesDaTelaDeRotina, Leitura } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { sugestoesDaRotina, type DistribuicaoLida, type SugestaoLida } from './sugestoesDaRotina.ts';

const COLUNAS_DA_SUGESTAO = 'id, regra, titulo, descricao, destaque, sugestao, situacao, motivo';
const DISTRIBUICOES_PARA_MARCAR = 30;

export function criarLeitorDasSugestoes(cliente: ClienteSupabase) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasSugestoesDaTelaDeRotina>> => {
    const [resposta, distribuicoes] = await Promise.all([
      cliente
        .from('sugestao_de_correcao')
        .select(COLUNAS_DA_SUGESTAO)
        .eq('fazenda_id', fazendaId)
        .in('situacao', ['aberta', 'sugerida', 'recusada'])
        .order('criado_em', { ascending: false }),
      cliente
        .from('evento')
        .select('id, dia_fato, payload')
        .eq('fazenda_id', fazendaId)
        .eq('tipo', 'distribuicao')
        .eq('situacao', 'aceito')
        .order('dia_fato', { ascending: false })
        .limit(DISTRIBUICOES_PARA_MARCAR),
    ]);
    if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
    if (distribuicoes.error !== null) return falha(falhaDaConsulta(distribuicoes.status));
    const linhas: readonly SugestaoLida[] = resposta.data;
    const lidas: readonly DistribuicaoLida[] = distribuicoes.data;
    return sucesso({ origem: 'real', conteudo: sugestoesDaRotina(linhas, lidas) });
  };
}
