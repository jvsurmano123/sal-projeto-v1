import type { DadosDaTela, DadosDasSugestoesDaTelaDeRotina, Leitura } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { sugestoesDaRotina } from './sugestoesDaRotina.ts';

const COLUNAS_DA_SUGESTAO = 'id, regra, titulo, descricao, destaque, sugestao';

type LinhaDaSugestao = {
  readonly id: string;
  readonly regra: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly destaque: string;
  readonly sugestao: string;
};

export function criarLeitorDasSugestoes(cliente: ClienteSupabase) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasSugestoesDaTelaDeRotina>> => {
    const resposta = await cliente
      .from('sugestao_de_correcao')
      .select(COLUNAS_DA_SUGESTAO)
      .eq('fazenda_id', fazendaId)
      .eq('situacao', 'aberta')
      .order('criado_em', { ascending: false });
    if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
    const linhas: readonly LinhaDaSugestao[] = resposta.data;
    return sucesso({ origem: 'real', conteudo: sugestoesDaRotina(linhas) });
  };
}
