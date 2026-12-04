import type { DadosDoPbcDaTelaDeVisao, TomDaTelaDeVisao } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { linhasDa, lerFuso, lerNomes, lerLinhasDasEntregas } from './consultasDaFazenda.ts';
import { entregasDaFazenda } from './entregasDaFazenda.ts';
import { diaNoFuso } from './formatos.ts';
import type {
  EntregaRecebida,
  InicioDaFazenda,
  IndicadorDoInicio,
  SituacaoDoIndicador,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';

export type AcaoDoInicio = { readonly prazo: string; readonly situacao: string };

export type LidoDoInicio = {
  readonly hojeIso: string;
  readonly pbc: DadosDoPbcDaTelaDeVisao | null;
  readonly entregas: readonly EntregaRecebida[];
  readonly acoes: readonly AcaoDoInicio[];
  readonly aprovacoesPendentes: number;
  readonly visita: { readonly relatorio: string; readonly consultor: string; readonly dia: string } | null;
};

function situacaoDoTom(tom: TomDaTelaDeVisao): SituacaoDoIndicador {
  if (tom === 'ok' || tom === 'warning' || tom === 'danger' || tom === 'estimado') return tom;
  return 'sem_base';
}

function indicadoresDoPbc(pbc: DadosDoPbcDaTelaDeVisao | null): readonly IndicadorDoInicio[] {
  if (pbc === null) return [];
  return pbc.blocos
    .flatMap((bloco) =>
      bloco.numeros
        .filter((numero) => numero.destaque === 'sim')
        .map((numero) => ({
          id: numero.id,
          rotulo: numero.rotulo,
          valor: numero.valor,
          unidade: numero.unidade ?? '',
          situacao: situacaoDoTom(numero.tom),
          detalhe: numero.detalhe ?? '',
          trecho: bloco.abrirDestino,
        })),
    )
    .slice(0, 6);
}

export function montarInicio(lido: LidoDoInicio): InicioDaFazenda {
  const abertas = lido.acoes.filter((acao) => acao.situacao === 'aberta');
  const entregas = lido.entregas.slice(0, 4);
  const nova = lido.entregas.find((entrega) => entrega.nova === 'sim');
  return {
    aprovacoesPendentes: lido.aprovacoesPendentes,
    entregaNova: nova?.titulo ?? 'Nenhuma entrega nova',
    acoesAbertas: abertas.length,
    acoesVencidas: abertas.filter((acao) => acao.prazo < lido.hojeIso).length,
    chuvaDiaria: [],
    chuvaPrevistaMm: 0,
    chuvaMediaMm: 0,
    indicadores: indicadoresDoPbc(lido.pbc),
    cotacoes: [],
    comentario:
      lido.visita === null
        ? { texto: 'Nenhum comentário recente da consultoria.', autor: 'Equipe Máxima', quando: '' }
        : { texto: lido.visita.relatorio, autor: lido.visita.consultor, quando: lido.visita.dia },
    entregas: entregas.map((entrega) => ({
      id: entrega.id,
      titulo: entrega.titulo,
      estado: entrega.nova === 'sim' ? 'Nova' : 'Entregue',
    })),
  };
}

type DependenciasDoInicio = {
  readonly cliente: ClienteSupabase;
  readonly fazendaId: string;
  readonly agora: number;
  readonly pbc: () => Promise<Resultado<DadosDoPbcDaTelaDeVisao | null, { readonly codigo: string }>>;
};

function visitaDoInicio(
  visita: { readonly relatorio: string; readonly dia: string; readonly consultor_id: string } | null,
  nomes: ReadonlyArray<{ readonly usuarioId: string; readonly nome: string }>,
): LidoDoInicio['visita'] {
  if (visita === null || visita.relatorio.trim() === '') return null;
  return {
    relatorio: visita.relatorio,
    consultor: nomes.find((nome) => nome.usuarioId === visita.consultor_id)?.nome ?? 'Equipe Máxima',
    dia: visita.dia,
  };
}

export async function lerInicioDaFazenda({
  cliente,
  fazendaId,
  agora,
  pbc,
}: DependenciasDoInicio): Promise<Resultado<InicioDaFazenda, { readonly codigo: string }>> {
  const fuso = await lerFuso(cliente, fazendaId);
  if (!fuso.ok) return fuso;
  const [linhas, nomes, pedidos, eventos, acoes, visita, pbcLido] = await Promise.all([
    lerLinhasDasEntregas(cliente, fazendaId),
    lerNomes(cliente, fazendaId),
    cliente.from('pedido_de_aprovacao').select('id').eq('fazenda_id', fazendaId).eq('situacao', 'pendente'),
    cliente.from('evento').select('id').eq('fazenda_id', fazendaId).eq('situacao', 'aguardando_aprovacao'),
    cliente.from('acao_do_plano').select('prazo, situacao').eq('fazenda_id', fazendaId),
    cliente
      .from('visita')
      .select('relatorio, dia, consultor_id')
      .eq('fazenda_id', fazendaId)
      .eq('situacao', 'concluida')
      .order('dia', { ascending: false })
      .limit(1)
      .maybeSingle(),
    pbc(),
  ]);
  if (!linhas.ok) return linhas;
  if (!nomes.ok) return nomes;
  const lidas = linhasDa(acoes);
  if (!lidas.ok) return lidas;
  if (pedidos.error !== null || eventos.error !== null || visita.error !== null) {
    return falha({ codigo: 'falha_no_servidor' });
  }
  return sucesso(
    montarInicio({
      hojeIso: diaNoFuso(agora, fuso.valor),
      pbc: pbcLido.ok ? pbcLido.valor : null,
      entregas: entregasDaFazenda(linhas.valor),
      acoes: lidas.valor,
      aprovacoesPendentes: pedidos.data.length + eventos.data.length,
      visita: visitaDoInicio(visita.data, nomes.valor),
    }),
  );
}
