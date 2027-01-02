import {
  avaliarMedidas,
  erroDasMedidas,
  lerNumeroDaMedida,
  medidaDoItem,
  type ItemDoRoteiroDeVisita,
  type MedidaDoItem,
  type MedidaRespondida,
  type RespostaDoItem,
  type RespostaDoRoteiro,
} from '@central/dominio';
import { z } from 'zod';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';
import type { RespostaSemFoto } from './useRespostaComFoto.ts';

export type MedidaDigitada = { readonly pastoId: string | null; readonly texto: string };

export type RascunhoDoItem = {
  readonly situacao: RespostaDoRoteiro | '';
  readonly medidas: ReadonlyArray<MedidaDigitada>;
  readonly observacao: string;
};

export const esquemaDoRascunho: z.ZodType<RascunhoDoItem> = z.object({
  situacao: z.enum(['ok', 'atencao', 'problema', '']),
  medidas: z.array(z.object({ pastoId: z.string().nullable(), texto: z.string() })),
  observacao: z.string(),
});

type Fotos = { readonly nova: string | null; readonly guardadas: number };

function digitada({ pastoId, valor }: MedidaRespondida): MedidaDigitada {
  return { pastoId, texto: String(valor).replace('.', ',') };
}

function medidasIniciais(medida: MedidaDoItem | null, resposta: RespostaDoItem | undefined) {
  if (medida === null) return [];
  const respondidas = resposta?.medidas ?? [];
  if (medida.forma === 'por_pasto') return respondidas.filter(({ pastoId }) => pastoId !== null).map(digitada);
  const unica = respondidas.find(({ pastoId }) => pastoId === null);
  return [unica === undefined ? { pastoId: null, texto: '' } : digitada(unica)];
}

export function rascunhoInicial(item: ItemDoRoteiroDeVisita, resposta: RespostaDoItem | undefined): RascunhoDoItem {
  return {
    situacao: resposta?.situacao ?? '',
    medidas: medidasIniciais(medidaDoItem(item), resposta),
    observacao: resposta?.observacao ?? '',
  };
}

export function rascunhoSeMudou(novo: RascunhoDoItem, inicial: RascunhoDoItem): RascunhoDoItem | null {
  return JSON.stringify(novo) === JSON.stringify(inicial) ? null : novo;
}

export function medidasLidas(medidas: ReadonlyArray<MedidaDigitada>): ReadonlyArray<MedidaRespondida> {
  return medidas.flatMap(({ pastoId, texto }) => {
    const valor = lerNumeroDaMedida(texto);
    return valor === null ? [] : [{ pastoId, valor }];
  });
}

function medidaErrada(medida: MedidaDoItem | null, medidas: ReadonlyArray<MedidaDigitada>): boolean {
  const naoLida = medidas.some(({ texto }) => texto.trim() !== '' && lerNumeroDaMedida(texto) === null);
  return naoLida || erroDasMedidas(medida, medidasLidas(medidas)) !== null;
}

function faltaFoto({ fotoObrigatoria }: ItemDoRoteiroDeVisita, { situacao }: RascunhoDoItem, fotos: Fotos): boolean {
  return fotoObrigatoria === 'sim' && situacao !== 'ok' && fotos.nova === null && fotos.guardadas === 0;
}

export function oQueFaltaNoItem(
  item: ItemDoRoteiroDeVisita,
  rascunho: RascunhoDoItem,
  fotos: Fotos,
): string | undefined {
  if (medidaErrada(medidaDoItem(item), rascunho.medidas)) return 'Confira a medida';
  if (rascunho.situacao === '') return 'Escolha Ok, Atenção ou Problema';
  if (faltaFoto(item, rascunho, fotos)) return 'Este item pede foto';
  return faltaEncurtar(rascunho.observacao);
}

export function sugestaoDoItem(item: ItemDoRoteiroDeVisita, { medidas, situacao }: RascunhoDoItem) {
  const avaliadas = avaliarMedidas({ medida: medidaDoItem(item), sugereAcao: item.sugereAcao }, medidasLidas(medidas));
  if (avaliadas.sugestao === null) return null;
  return {
    marcarAtencao: situacao === '' || situacao === 'ok',
    gerarAcao: avaliadas.sugestao.gerarAcao,
  };
}

function instanteDaResposta(agora: number, anterior: RespostaDoItem | undefined): string {
  const depoisDaAnterior = anterior === undefined ? agora : Date.parse(anterior.em) + 1;
  return new Date(Math.max(agora, depoisDaAnterior)).toISOString();
}

type RespostaParaGravar = {
  readonly visitaId: string;
  readonly item: ItemDoRoteiroDeVisita;
  readonly rascunho: RascunhoDoItem;
  readonly anterior: RespostaDoItem | undefined;
  readonly agora: number;
};

export function payloadDoItem(resposta: RespostaParaGravar): RespostaSemFoto | null {
  const { visitaId, item, rascunho, anterior, agora } = resposta;
  if (rascunho.situacao === '') return null;
  return {
    visitaId,
    itemId: item.id,
    situacao: rascunho.situacao,
    fotoRef: null,
    em: instanteDaResposta(agora, anterior),
    ...(medidaDoItem(item) === null ? {} : { medidas: medidasLidas(rascunho.medidas) }),
    observacao: rascunho.observacao.trim(),
  };
}
