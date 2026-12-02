import {
  gadoDoLote,
  paraDiaDaFazenda,
  parametrosDeManejoDaFazenda,
  sucesso,
  type DiaDaFazenda,
  type Epoca,
  type ErroDoManejoDaFazenda,
  type ParametrosDeManejo,
  type ReferenciaDaLotacao,
  type Resultado,
} from '@central/dominio';
import type { Relogio } from '../compartilhado/portas.ts';
import type { LeitorDeRebanho, LoteAtivo } from '../rebanho/portas.ts';
import { montarLotacaoConsultada, type FazendaDaLotacao, type LotacaoConsultada } from './lotacaoConsultada.ts';
import { calcularPastos, type ErroDoPastoNaLotacao, type GadoDoLoteAtivo } from './pastosDaLotacao.ts';
import type { LeitorDePadroes, LeitorDePastagem, PadroesVigentes } from './portas.ts';

export type DependenciasDaLotacao = {
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly relogio: Relogio;
};

export type PedidoDeLotacao = {
  readonly fazenda: FazendaDaLotacao;
  readonly data?: DiaDaFazenda;
  readonly epoca: Epoca;
};

export type ErroDaConsultaDaLotacao = ErroDoManejoDaFazenda | ErroDoPastoNaLotacao;

export type DadosDaLotacao = Awaited<ReturnType<typeof lerDadosDaLotacao>>;

export async function lerLotacao(
  dependencias: DependenciasDaLotacao,
  pedido: PedidoDeLotacao,
): Promise<Resultado<LotacaoConsultada, ErroDaConsultaDaLotacao>> {
  const lidos = await lerDadosDaLotacao(dependencias, pedido.fazenda.id);
  return calcularLotacao(dependencias.relogio, pedido, lidos);
}

export function calcularLotacao(
  relogio: Relogio,
  pedido: PedidoDeLotacao,
  lidos: DadosDaLotacao,
): Resultado<LotacaoConsultada, ErroDaConsultaDaLotacao> {
  const { pastagem, padroes, ajusteDaFazenda, lotes } = lidos;
  const manejo = parametrosDeManejoDaFazenda(padroes.parametrosDeManejo.manejo, ajusteDaFazenda);
  if (!manejo.ok) {
    return manejo;
  }
  const gadoDosLotes = gadoDosLotesAtivos(lotes, padroes);
  const pastos = calcularPastos({
    pastagem,
    padrao: { forrageiras: padroes.forrageiras.parametros, manejoDaFazenda: manejo.valor },
    gadoDosLotes,
  });
  if (!pastos.ok) {
    return pastos;
  }
  return sucesso(
    montarLotacaoConsultada({
      referencia: referenciaDaConsulta(relogio, pedido, manejo.valor),
      pastos: pastos.valor,
      gadoDosLotes,
      padroes,
    }),
  );
}

function referenciaDaConsulta(
  relogio: Relogio,
  pedido: PedidoDeLotacao,
  manejo: ParametrosDeManejo,
): ReferenciaDaLotacao {
  return {
    dia: pedido.data ?? paraDiaDaFazenda(relogio.agora(), pedido.fazenda.fuso),
    epoca: pedido.epoca,
    faixas: manejo.faixasDeLotacao,
  };
}

export async function lerDadosDaLotacao(
  dependencias: Pick<DependenciasDaLotacao, 'pastagem' | 'padroes' | 'rebanho'>,
  fazendaId: string,
) {
  const [pastos, parametros, vedacoes, padroes, ajusteDaFazenda, lotes] = await Promise.all([
    dependencias.pastagem.lerPastos(fazendaId),
    dependencias.pastagem.lerParametrosDosPastos(fazendaId),
    dependencias.pastagem.lerVedacoes(fazendaId),
    dependencias.padroes.lerPadroesVigentes(),
    dependencias.padroes.lerAjusteDaFazenda(fazendaId),
    dependencias.rebanho.lerLotesAtivos(fazendaId),
  ]);
  return { pastagem: { pastos, parametros, vedacoes }, padroes, ajusteDaFazenda, lotes };
}

export function gadoDosLotesAtivos(
  lotes: ReadonlyArray<LoteAtivo>,
  padroes: PadroesVigentes,
): ReadonlyArray<GadoDoLoteAtivo> {
  return lotes.map((lote) => ({ lote, gado: gadoDoLote(lote.composicao, padroes.categorias.uaDeReferencia) }));
}
