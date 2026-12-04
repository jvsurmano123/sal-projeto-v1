import type { DadosDaTela, DadosDoHistoricoDeDistribuicoesDaTelaDeRotina, Leitura, Relogio } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerLinhasDasDistribuicoes } from '../fazendaDoDono/leiturasDoCampo.ts';
import { distribuicoesDaRotina } from './distribuicoesDaRotina.ts';

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export function criarLeitorDasDistribuicoes({ cliente, relogio }: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoHistoricoDeDistribuicoesDaTelaDeRotina>> => {
    const linhas = await lerLinhasDasDistribuicoes(cliente, fazendaId, relogio.agora());
    return linhas.ok ? sucesso({ origem: 'real', conteudo: distribuicoesDaRotina(linhas.valor) }) : linhas;
  };
}
