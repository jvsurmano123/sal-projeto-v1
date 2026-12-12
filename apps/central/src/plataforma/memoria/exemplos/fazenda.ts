import { falha, sucesso } from '@central/dominio';
import type { ExemplosDaFazenda, OrigemDaLeitura } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import { paginaDaBuscaDeExemplo } from './buscaDeExemplo.ts';
import { DISTRIBUICOES } from './fazendaDeAcompanhamento.ts';
import { DOCUMENTOS } from './fazendaDosDocumentos.ts';
import { EXTRATO_DE_DESPESAS } from './fazendaDaDespesa.ts';
import { LINHA_DO_TEMPO } from './fazendaDaLinhaDoTempo.ts';
import { ENTREGAS } from './fazendaDeEntregas.ts';
import { ESTOQUE } from './fazendaDoEstoque.ts';
import { REVISOES } from './fazendaDeRevisoes.ts';
import { AJUDA_DA_FAZENDA, AJUSTES, AVISOS_DA_FAZENDA, BUSCA_DA_FAZENDA, PREFERENCIAS } from './fazendaDeApoio.ts';
import { INICIO, NUTRICAO, PASTAGEM, PLANO_TATICO, REBANHO } from './fazendaDeOperacao.ts';

function pronto<T>(conteudo: T, origem: OrigemDaLeitura = 'exemplo') {
  return () => Promise.resolve(sucesso({ origem, conteudo }));
}

const naoGrava = () => Promise.resolve(sucesso('exemplo' as const));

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
  lerExtratoDeDespesas: pronto(EXTRATO_DE_DESPESAS),
  lerLinhaDoTempo: pronto(LINHA_DO_TEMPO),
  lerDistribuicoes: pronto(DISTRIBUICOES),
  lerAjuda: pronto(AJUDA_DA_FAZENDA, 'estatico'),
  lerBusca: (pedido) =>
    Promise.resolve(
      sucesso({ origem: 'exemplo' as const, conteudo: paginaDaBuscaDeExemplo(BUSCA_DA_FAZENDA, pedido) }),
    ),
  lerAvisos: pronto(AVISOS_DA_FAZENDA),
  lerAjustes: pronto(AJUSTES),
  lerPreferencias: pronto(PREFERENCIAS),
  lerEventosParaAvaliar: pronto([]),
  marcarEntregaLida: naoGrava,
  decidirRevisao: naoGrava,
  salvarAjustes: naoGrava,
  responderNotaRapida: naoGrava,
  gerarLinkDaEntrega: () => Promise.resolve(falha({ codigo: 'exemplo' })),
};
