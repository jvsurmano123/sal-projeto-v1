import type { DadosDaTela, DadosDasRevisoesDaTelaDeRotina, Leitura, Relogio } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerFuso, lerNomes, linhasDa } from '../fazendaDoDono/consultasDaFazenda.ts';
import { diaNoFuso, somarDias } from '../fazendaDoDono/formatos.ts';
import type { LinhaDaRevisao } from '../fazendaDoDono/revisoesDaFazenda.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { revisoesDaRotina } from './revisoesDaRotina.ts';

const COLUNAS_DO_EVENTO = 'id, tipo, dia_fato, registrado_em, autor_id, payload';
const DIAS_DA_JANELA = 30;

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export function idsDosEventosDasRevisoes(revisoes: readonly LinhaDaRevisao[]): readonly string[] {
  return revisoes.map((revisao) => revisao.evento_id);
}

function contarResolvidas(cliente: ClienteSupabase, fazendaId: string, desde: string) {
  return cliente
    .from('evento_revisao')
    .select('id')
    .eq('fazenda_id', fazendaId)
    .gte('resolvido_em', `${desde}T00:00:00Z`);
}

export function criarLeitorDasRevisoes({ cliente, relogio }: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasRevisoesDaTelaDeRotina>> => {
    const [fuso, nomes] = await Promise.all([lerFuso(cliente, fazendaId), lerNomes(cliente, fazendaId)]);
    if (!fuso.ok) return fuso;
    if (!nomes.ok) return nomes;
    const desde = somarDias(diaNoFuso(relogio.agora(), fuso.valor), -DIAS_DA_JANELA);
    const [revisoes, resolvidas] = await Promise.all([
      cliente
        .from('evento_revisao')
        .select('evento_id, motivo, detalhe, criado_em')
        .eq('fazenda_id', fazendaId)
        .is('resolucao', null),
      contarResolvidas(cliente, fazendaId, desde),
    ]);
    const r = linhasDa(revisoes);
    if (!r.ok) return r;
    if (resolvidas.error !== null) return falha(falhaDaConsulta(resolvidas.status));
    const ids = idsDosEventosDasRevisoes(r.valor);
    const eventos =
      ids.length === 0
        ? { data: [], error: null, status: 200 }
        : await cliente.from('evento').select(COLUNAS_DO_EVENTO).eq('fazenda_id', fazendaId).in('id', ids);
    const e = linhasDa(eventos);
    if (!e.ok) return e;
    return sucesso({
      origem: 'real',
      conteudo: revisoesDaRotina({
        fuso: fuso.valor,
        revisoes: r.valor,
        eventos: e.valor,
        nomes: nomes.valor,
        resolvidasEm30Dias: resolvidas.data.length,
      }),
    });
  };
}
