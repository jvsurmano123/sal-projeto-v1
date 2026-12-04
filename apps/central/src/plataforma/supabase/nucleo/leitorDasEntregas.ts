import type { DadosDaTela, DadosDasEntregasDaTelaDeDocumentos, Leitura, Relogio } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerFuso, linhasDa } from '../fazendaDoDono/consultasDaFazenda.ts';
import { diaNoFuso } from '../fazendaDoDono/formatos.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { entregasDaTela } from './entregasDaTela.ts';

const COLUNAS_DA_ENTREGA = 'id, documento_versao_id, entregue_em';
const COLUNAS_DA_VERSAO = 'id, documento_id, numero, publicado_em';
const COLUNAS_DO_DOCUMENTO = 'id, tipo, ano, versao_publicada_id';

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export function anoNoFuso(instante: number, fuso: string): number {
  return Number(diaNoFuso(instante, fuso).slice(0, 4));
}

export function criarLeitorDasEntregas({ cliente, relogio }: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasEntregasDaTelaDeDocumentos>> => {
    const fuso = await lerFuso(cliente, fazendaId);
    if (!fuso.ok) return fuso;
    const [entregas, versoes, documentos, leituras] = await Promise.all([
      cliente.from('entrega').select(COLUNAS_DA_ENTREGA).eq('fazenda_id', fazendaId),
      cliente.from('documento_versao').select(COLUNAS_DA_VERSAO).eq('fazenda_id', fazendaId),
      cliente.from('documento').select(COLUNAS_DO_DOCUMENTO).eq('fazenda_id', fazendaId),
      cliente.from('entrega_leitura').select('entrega_id, usuario_id').eq('fazenda_id', fazendaId),
    ]);
    const e = linhasDa(entregas);
    if (!e.ok) return e;
    const v = linhasDa(versoes);
    if (!v.ok) return v;
    const d = linhasDa(documentos);
    if (!d.ok) return d;
    if (leituras.error !== null) return falha(falhaDaConsulta(leituras.status));
    const anoAtual = anoNoFuso(relogio.agora(), fuso.valor);
    return sucesso({
      origem: 'real',
      conteudo: entregasDaTela({
        anoAtual,
        fuso: fuso.valor,
        entregas: e.valor,
        versoes: v.valor,
        documentos: d.valor,
        leituras: leituras.data,
      }),
    });
  };
}
