import type { DadosDaTela, DadosDasVisitasDaTelaDeRotina, Leitura } from '@central/aplicacao';
import { esquemaDaLinhaDaVisita } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerLinhasDasEntregas } from '../fazendaDoDono/consultasDaFazenda.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { ultimasEntregasDasVisitas } from './entregasDasVisitas.ts';
import { visitasDaRotina, type VisitaLida } from './visitasDaRotina.ts';

type LinhaDaVisita = {
  readonly id: string;
  readonly dia: string;
  readonly objetivo: string;
  readonly situacao: string;
  readonly consultor_id: string;
};

function situacaoDaLinha(linha: LinhaDaVisita): VisitaLida['situacao'] {
  if (linha.situacao === 'cancelada') return 'cancelada';
  const lida = esquemaDaLinhaDaVisita.safeParse(linha);
  return lida.success ? lida.data.situacao : 'ilegivel';
}

export function visitasLidas(linhas: readonly LinhaDaVisita[]): readonly VisitaLida[] {
  return linhas.map((linha) => ({
    id: linha.id,
    dia: linha.dia,
    objetivo: linha.objetivo,
    situacao: situacaoDaLinha(linha),
    consultorId: linha.consultor_id,
  }));
}

export function criarLeitorDasVisitas(cliente: ClienteSupabase) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasVisitasDaTelaDeRotina>> => {
    const [visitas, linhas] = await Promise.all([
      cliente.from('visita').select().eq('fazenda_id', fazendaId).order('dia', { ascending: false }),
      lerLinhasDasEntregas(cliente, fazendaId),
    ]);
    if (visitas.error !== null) return falha(falhaDaConsulta(visitas.status));
    if (!linhas.ok) return linhas;
    const { nomes, fuso } = linhas.valor;
    const conteudo = visitasDaRotina({
      visitas: visitasLidas(visitas.data),
      nomes: new Map(nomes.map(({ usuarioId, nome }) => [usuarioId, nome])),
      entregas: ultimasEntregasDasVisitas(linhas.valor),
      fuso,
    });
    return sucesso({ origem: 'real', conteudo });
  };
}
