import type { DadosDaTela, DadosDasVisitasDaTelaDeRotina, Leitura } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { visitasDaRotina, type VisitaLida } from './visitasDaRotina.ts';

const COLUNAS_DA_VISITA = 'id, dia, objetivo, situacao, relatorio, consultor_id';
const SITUACOES = ['agendada', 'em_andamento', 'concluida', 'cancelada'] as const;

type LinhaDaVisita = {
  readonly id: string;
  readonly dia: string;
  readonly objetivo: string;
  readonly situacao: string;
  readonly relatorio: string;
  readonly consultor_id: string;
};

function situacaoDaLinha(valor: string) {
  return SITUACOES.find((conhecida) => conhecida === valor);
}

export function visitasLidas(linhas: readonly LinhaDaVisita[]): readonly VisitaLida[] {
  return linhas.flatMap((linha) => {
    const situacao = situacaoDaLinha(linha.situacao);
    if (situacao === undefined) return [];
    return [
      {
        id: linha.id,
        dia: linha.dia,
        objetivo: linha.objetivo,
        situacao,
        relatorio: linha.relatorio,
        consultorId: linha.consultor_id,
      },
    ];
  });
}

export function criarLeitorDasVisitas(cliente: ClienteSupabase) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasVisitasDaTelaDeRotina>> => {
    const [visitas, pessoas] = await Promise.all([
      cliente.from('visita').select(COLUNAS_DA_VISITA).eq('fazenda_id', fazendaId).order('dia', { ascending: false }),
      cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }),
    ]);
    if (visitas.error !== null) return falha(falhaDaConsulta(visitas.status));
    if (pessoas.error !== null) return falha(falhaDaConsulta(pessoas.status));
    const nomes = new Map(pessoas.data.map((pessoa) => [pessoa.usuario_id, pessoa.nome]));
    return sucesso({ origem: 'real', conteudo: visitasDaRotina({ visitas: visitasLidas(visitas.data), nomes }) });
  };
}
