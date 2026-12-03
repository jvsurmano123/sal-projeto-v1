import { sucesso } from '@central/dominio';
import type { ExemplosDaFazenda } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import {
  DISTRIBUICOES,
  DOCUMENTOS,
  ENTREGAS,
  LINHA_DO_TEMPO,
  REVISOES,
} from './fazendaDeAcompanhamento.ts';
import { AJUDA_DA_FAZENDA, AJUSTES, AVISOS_DA_FAZENDA, BUSCA_DA_FAZENDA, PREFERENCIAS } from './fazendaDeApoio.ts';
import { ESTOQUE, INICIO, NUTRICAO, PASTAGEM, PLANO_TATICO, REBANHO } from './fazendaDeOperacao.ts';

function pronto<T>(valor: T) {
  return () => Promise.resolve(sucesso(valor));
}

export const exemplosDaFazenda: ExemplosDaFazenda = {
  lerInicio: pronto(INICIO),
  lerRebanho: pronto(REBANHO),
  lerPastagem: pronto(PASTAGEM),
  lerNutricao: pronto(NUTRICAO),
  lerPlanoTatico: pronto(PLANO_TATICO),
  lerEstoque: pronto(ESTOQUE),
  lerEntregas: pronto(ENTREGAS),
  lerRevisoes: pronto(REVISOES),
  lerDocumentos: pronto(DOCUMENTOS),
  lerLinhaDoTempo: pronto(LINHA_DO_TEMPO),
  lerDistribuicoes: pronto(DISTRIBUICOES),
  lerAjuda: pronto(AJUDA_DA_FAZENDA),
  lerBusca: pronto(BUSCA_DA_FAZENDA),
  lerAvisos: pronto(AVISOS_DA_FAZENDA),
  lerAjustes: pronto(AJUSTES),
  lerPreferencias: pronto(PREFERENCIAS),
};
