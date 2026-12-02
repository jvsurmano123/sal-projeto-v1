import { ehDepoisDe, paraDiaDaFazenda, type DiaDaFazenda, type Fuso, type Instante } from '../compartilhado/datas.ts';
import type { Hectares } from '../compartilhado/hectares.ts';
import type { IdDeEvento } from '../compartilhado/ids.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { Quilos } from '../nutricao/quilos.ts';
import { VERSAO_REGRA_DOS_TRATOS, type TratoRegistrado } from './tratoExecutado.ts';

export type EventoDoTratoExecutado = {
  readonly id: IdDeEvento;
  readonly tipo: 'trato_executado';
  readonly payloadVersao: 1;
  readonly regraVersao: typeof VERSAO_REGRA_DOS_TRATOS;
  readonly fazendaId: string;
  readonly diaFato: DiaDaFazenda;
  readonly registradoEm: Instante;
  readonly versoesConhecidas: Readonly<Record<string, never>>;
  readonly payload: {
    readonly operacaoId: string;
    readonly pastoId: string;
    readonly insumoId: string;
    readonly areaFeita: Hectares;
    readonly quantidade: Quilos;
  };
};

export type DadosDoTratoExecutado = {
  readonly id: IdDeEvento;
  readonly agora: Instante;
  readonly fusoDaFazenda: Fuso;
  readonly fazendaId: string;
  readonly registrado: TratoRegistrado;
};

export type ErroDoEventoDoTratoExecutado = { readonly codigo: 'dia_no_futuro'; readonly diaFato: DiaDaFazenda };

export function criarEventoDoTratoExecutado(
  entrada: DadosDoTratoExecutado,
): Resultado<EventoDoTratoExecutado, ErroDoEventoDoTratoExecutado> {
  const { trato, baixaDeEstoque } = entrada.registrado;
  if (ehDepoisDe(trato.dia, paraDiaDaFazenda(entrada.agora, entrada.fusoDaFazenda))) {
    return falha({ codigo: 'dia_no_futuro', diaFato: trato.dia });
  }
  return sucesso({
    id: entrada.id,
    tipo: 'trato_executado',
    payloadVersao: 1,
    regraVersao: VERSAO_REGRA_DOS_TRATOS,
    fazendaId: entrada.fazendaId,
    diaFato: trato.dia,
    registradoEm: entrada.agora,
    versoesConhecidas: {},
    payload: {
      operacaoId: trato.operacaoId,
      pastoId: trato.pastoId,
      insumoId: baixaDeEstoque.insumoId,
      areaFeita: trato.areaFeita,
      quantidade: trato.quantidade,
    },
  });
}
