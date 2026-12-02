import {
  areaEfetiva,
  capacidadeDeSuporteDoPasto,
  falha,
  parametrosEfetivosDoPasto,
  sucesso,
  type ErroDeAreaEfetiva,
  type ErroDeCapacidadeDeSuporte,
  type ErroDoPasto,
  type Falha,
  type GadoDoLote,
  type ParametrosDaForrageira,
  type ParametrosDeManejo,
  type ParcelaDoPesoMedio,
  type PastoNaLotacao,
  type Resultado,
  type SuporteNasEpocas,
} from '@central/dominio';
import type { LoteAtivo } from '../rebanho/portas.ts';
import type { ParametrosDoPastoNaFazenda, PastoDaFazenda, VedacaoNaLotacao } from './portas.ts';

export type ErroDoPastoNaLotacao =
  | { readonly codigo: 'forrageira_fora_do_padrao'; readonly pastoId: string; readonly forrageiraId: string }
  | {
      readonly codigo: 'parametros_do_pasto_invalidos';
      readonly pastoId: string;
      readonly motivo: ErroDoPasto | ErroDeCapacidadeDeSuporte | ErroDeAreaEfetiva;
    };

export type GadoDoLoteAtivo = { readonly lote: LoteAtivo; readonly gado: GadoDoLote };

export type PastoCalculado = PastoDaFazenda & {
  readonly situacao: 'calculado';
  readonly suporteNasEpocas: SuporteNasEpocas;
  readonly naLotacao: PastoNaLotacao;
};

export type PastoSemParametros = PastoDaFazenda & { readonly situacao: 'sem_parametros' };

export type PastoDaConsulta = PastoCalculado | PastoSemParametros;

export type PastagemLida = {
  readonly pastos: ReadonlyArray<PastoDaFazenda>;
  readonly parametros: ReadonlyArray<ParametrosDoPastoNaFazenda>;
  readonly vedacoes: ReadonlyArray<VedacaoNaLotacao>;
};

export type PadraoDosPastos = {
  readonly forrageiras: ReadonlyMap<string, ParametrosDaForrageira>;
  readonly manejoDaFazenda: ParametrosDeManejo;
};

type ContextoDoPasto = {
  readonly pastagem: PastagemLida;
  readonly padrao: PadraoDosPastos;
  readonly gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>;
};

export function calcularPastos(
  contexto: ContextoDoPasto,
): Resultado<ReadonlyArray<PastoDaConsulta>, ErroDoPastoNaLotacao> {
  const resultados = contexto.pastagem.pastos.map((pasto) => calcularPasto(pasto, contexto));
  const primeiraFalha = resultados.find((resultado): resultado is Falha<ErroDoPastoNaLotacao> => !resultado.ok);
  if (primeiraFalha !== undefined) {
    return primeiraFalha;
  }
  return sucesso(resultados.flatMap((resultado) => (resultado.ok ? [resultado.valor] : [])));
}

function calcularPasto(
  pasto: PastoDaFazenda,
  contexto: ContextoDoPasto,
): Resultado<PastoDaConsulta, ErroDoPastoNaLotacao> {
  const { pastoId } = pasto;
  const parametros = contexto.pastagem.parametros.find((candidato) => candidato.pastoId === pastoId);
  if (parametros === undefined) {
    return sucesso({ ...pasto, situacao: 'sem_parametros' });
  }
  const forrageira = contexto.padrao.forrageiras.get(parametros.forrageiraId);
  if (forrageira === undefined) {
    return falha({ codigo: 'forrageira_fora_do_padrao', pastoId, forrageiraId: parametros.forrageiraId });
  }
  const forragem = suporteEAreaDoPasto(pasto, parametros, {
    forrageira,
    manejoDaFazenda: contexto.padrao.manejoDaFazenda,
  });
  if (!forragem.ok) {
    return falha({ codigo: 'parametros_do_pasto_invalidos', pastoId, motivo: forragem.erro });
  }
  return sucesso({
    ...pasto,
    situacao: 'calculado',
    suporteNasEpocas: forragem.valor.suporte,
    naLotacao: naLotacao(pasto, forragem.valor, contexto),
  });
}

function naLotacao(
  pasto: PastoDaFazenda,
  forragem: Pick<PastoNaLotacao, 'areaEfetiva' | 'suporte'>,
  contexto: ContextoDoPasto,
): PastoNaLotacao {
  const { pastoId } = pasto;
  return {
    ...forragem,
    gado: gadoNoPasto(pastoId, contexto.gadoDosLotes),
    vedacoes: contexto.pastagem.vedacoes.filter((vedada) => vedada.pastoId === pastoId).map(({ vedacao }) => vedacao),
  };
}

function suporteEAreaDoPasto(
  pasto: PastoDaFazenda,
  parametros: ParametrosDoPastoNaFazenda,
  padrao: { readonly forrageira: ParametrosDaForrageira; readonly manejoDaFazenda: ParametrosDeManejo },
): Resultado<
  Pick<PastoNaLotacao, 'areaEfetiva' | 'suporte'>,
  ErroDoPasto | ErroDeCapacidadeDeSuporte | ErroDeAreaEfetiva
> {
  const efetivos = parametrosEfetivosDoPasto(padrao, parametros.ajuste);
  if (!efetivos.ok) {
    return efetivos;
  }
  const suporte = capacidadeDeSuporteDoPasto({
    parametros: efetivos.valor,
    fracaoDeProducaoEfetiva: parametros.fracaoDeProducaoEfetiva,
  });
  if (!suporte.ok) {
    return suporte;
  }
  const area = areaEfetiva(pasto.areaFormada, parametros.fracaoDeAreaEfetiva);
  if (!area.ok) {
    return area;
  }
  const { nasAguas, naSeca, mediaDoAno } = suporte.valor;
  return sucesso({ areaEfetiva: area.valor, suporte: { nasAguas, naSeca, mediaDoAno } });
}

function gadoNoPasto(pastoId: string, gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>): ReadonlyArray<ParcelaDoPesoMedio> {
  return gadoDosLotes.flatMap(({ lote, gado }) =>
    lote.local.tipo === 'pasto' && lote.local.pastoId === pastoId && gado.situacao === 'com_peso' ? [gado.gado] : [],
  );
}
