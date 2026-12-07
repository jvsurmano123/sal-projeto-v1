import type { DadosDaTela, DadosDaLinhaDoTempoDaTelaDeVisao, Leitura, Relogio } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import {
  linhaDoTempoDaFazenda,
  type AcaoLida,
  type AlertaLido,
  type EventoLido,
  type VisitaLida,
} from './linhaDoTempoDaFazenda.ts';

const COLUNAS_DO_EVENTO = 'id, tipo, dia_fato, registrado_em, autor_id, payload';
const COLUNAS_DA_VISITA = 'id, dia, hora, objetivo, consultor_id, situacao';
const COLUNAS_DA_ACAO = 'id, titulo, feita_em, validada_em, situacao';
const COLUNAS_DO_ALERTA = 'id, titulo, detalhe, gravidade, aberto_em, situacao';
const COLUNAS_DA_ENTREGA =
  'id, entregue_em, documento_versao!entrega_documento_versao_id_fk (numero, documento!documento_versao_documento_id_fk (tipo, ano))';

type LinhaDaEntrega = {
  readonly id: string;
  readonly entregue_em: string;
  readonly documento_versao: {
    readonly numero: number;
    readonly documento: { readonly tipo: string; readonly ano: number | null } | null;
  } | null;
};

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export function criarLeitorDaLinhaDoTempo({ cliente, relogio }: Dependencias) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDaLinhaDoTempoDaTelaDeVisao>> => {
    const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
    const [eventos, entregas, visitas, acoes, alertas, pastos, pessoas, fuso] = await Promise.all([
      cliente
        .from('evento')
        .select(COLUNAS_DO_EVENTO)
        .eq('fazenda_id', fazendaId)
        .in('situacao', ['aceito', 'em_revisao'])
        .order('registrado_em', { ascending: false })
        .limit(300),
      cliente.from('entrega').select(COLUNAS_DA_ENTREGA).eq('fazenda_id', fazendaId).limit(80),
      cliente.from('visita').select(COLUNAS_DA_VISITA).eq('fazenda_id', fazendaId).limit(80),
      cliente.from('acao_do_plano').select(COLUNAS_DA_ACAO).eq('fazenda_id', fazendaId),
      cliente.from('alerta_da_fazenda').select(COLUNAS_DO_ALERTA).eq('fazenda_id', fazendaId),
      cliente.from('pasto').select('id, nome').eq('fazenda_id', fazendaId),
      cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }),
      lerFuso(fazendaId),
    ]);
    if (eventos.error !== null) return falha(falhaDaConsulta(eventos.status));
    if (entregas.error !== null) return falha(falhaDaConsulta(entregas.status));
    if (visitas.error !== null) return falha(falhaDaConsulta(visitas.status));
    if (acoes.error !== null) return falha(falhaDaConsulta(acoes.status));
    if (alertas.error !== null) return falha(falhaDaConsulta(alertas.status));
    if (pastos.error !== null) return falha(falhaDaConsulta(pastos.status));
    if (pessoas.error !== null) return falha(falhaDaConsulta(pessoas.status));
    const linhasDasEntregas: ReadonlyArray<LinhaDaEntrega> = entregas.data;
    return sucesso({
      origem: 'real',
      conteudo: linhaDoTempoDaFazenda({
        hojeIso,
        fuso,
        autores: new Map(pessoas.data.map((pessoa) => [pessoa.usuario_id, pessoa.nome])),
        pastos: new Map(pastos.data.map((pasto) => [pasto.id, pasto.nome])),
        eventos: eventos.data,
        entregas: linhasDasEntregas.flatMap((linha) => {
          const versao = linha.documento_versao;
          if (versao === null || versao.documento === null) return [];
          return [
            {
              id: linha.id,
              entregue_em: linha.entregue_em,
              tipo: versao.documento.tipo,
              ano: versao.documento.ano,
              numero: versao.numero,
            },
          ];
        }),
        visitas: visitas.data,
        acoes: acoes.data,
        alertas: alertas.data,
      }),
    });
  };
}

export type { AcaoLida, AlertaLido, EventoLido, VisitaLida };
