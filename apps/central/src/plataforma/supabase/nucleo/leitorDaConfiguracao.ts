import type { DadosDaTela, DadosDasConfiguracoesDaTelaDeCadastro, Leitura } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { configuracoesDaTela, type LidoDaConfiguracao } from './configuracaoDaFazenda.ts';

function lerDoBanco(cliente: ClienteSupabase, fazendaId: string) {
  return Promise.all([
    cliente
      .from('configuracao_da_fazenda')
      .select('peso_do_saco_kg, capacidade_do_veiculo_kg')
      .eq('fazenda_id', fazendaId)
      .maybeSingle(),
    cliente.from('fazenda').select('nome').eq('id', fazendaId).maybeSingle(),
    cliente.from('raca_fazenda').select('nome, ativo').eq('fazenda_id', fazendaId).order('nome'),
  ]);
}

type Lido = Awaited<ReturnType<typeof lerDoBanco>>;

function lidoDaConfiguracao([configuracao, fazenda, racas]: Lido): LidoDaConfiguracao {
  return {
    fazenda: fazenda.data?.nome ?? null,
    pesoDoSacoKg: configuracao.data?.peso_do_saco_kg ?? null,
    capacidadeDoVeiculoKg: configuracao.data?.capacidade_do_veiculo_kg ?? null,
    racas: racas.data ?? [],
  };
}

export function criarLeitorDaConfiguracao(cliente: ClienteSupabase) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasConfiguracoesDaTelaDeCadastro>> => {
    const lido = await lerDoBanco(cliente, fazendaId);
    const comErro = lido.find((resposta) => resposta.error !== null);
    if (comErro !== undefined) return falha(falhaDaConsulta(comErro.status));
    return sucesso({ origem: 'real', conteudo: configuracoesDaTela(lidoDaConfiguracao(lido)) });
  };
}
