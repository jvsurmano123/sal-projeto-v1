import {
  falha,
  respostasNoAparelho,
  sucesso,
  type PayloadsDoCampo,
  type RespostaDoItem,
  type Resultado,
} from '@central/dominio';
import { fotoComErroDefinitivo, type CofreDeFotos, type FotoNoAparelho, type FotoPendente } from './fotosDoCampo.ts';
import {
  criarLancarNoCampo,
  type ComandoDeLancarNoCampo,
  type DependenciasDeLancarNoCampo,
  type ErroDeLancarNoCampo,
} from './lancarNoCampo.ts';
import type { ItemDaFila } from './portas.ts';

type RespostaDoRoteiro = PayloadsDoCampo['roteiro_item'];

export type ComandoDeFicarSemAFoto = Omit<ComandoDeLancarNoCampo, 'fato' | 'idReservado'> & {
  readonly foto: Pick<FotoPendente, 'id' | 'eventoId'>;
  readonly lancamentoId: string;
};

export type ErroDeFicarSemAFoto = ErroDeLancarNoCampo | { readonly codigo: 'foto_sem_defeito' | 'nao_encontrado' };

type Dependencias = DependenciasDeLancarNoCampo & { readonly cofreFotos: CofreDeFotos };

const NAO_ENTROU_NA_CONTA: ReadonlyArray<ItemDaFila['situacao']> = ['recusado', 'rejeitado', 'anulado'];

function respostaNaConta(item: ItemDaFila | null | undefined): RespostaDoRoteiro | null {
  if (item?.lancamento.tipo !== 'roteiro_item' || NAO_ENTROU_NA_CONTA.includes(item.situacao)) return null;
  return item.lancamento.payload;
}

export function podeFicarSemAFoto({ caso, item }: FotoNoAparelho): boolean {
  return caso === 'arquivo_recusado' && respostaNaConta(item) !== null;
}

function desconto({ visitaId, itemId }: RespostaDoRoteiro, vale: RespostaDoItem): RespostaDoRoteiro | null {
  const { situacao, medidas, observacao, em } = vale;
  if (situacao === null) return null;
  return {
    visitaId,
    itemId,
    situacao,
    fotoRef: null,
    em: new Date(Date.parse(em) - 1).toISOString(),
    ...(medidas === null ? {} : { medidas }),
    ...(observacao === null ? {} : { observacao }),
    quantidadeDeFotos: 0,
    fotosDescartadas: 1,
  };
}

function descontoNaFila(
  fila: ReadonlyArray<ItemDaFila>,
  original: RespostaDoRoteiro,
  autorId: string,
): RespostaDoRoteiro | null {
  const { visitaId, itemId } = original;
  const vale = respostasNoAparelho(fila, { visitaId, autorId }).get(itemId);
  return vale === undefined ? null : desconto(original, vale);
}

export function criarFicarSemAFoto({ cofreFotos, ...doCampo }: Dependencias) {
  const lancar = criarLancarNoCampo(doCampo);
  return async (comando: ComandoDeFicarSemAFoto): Promise<Resultado<null, ErroDeFicarSemAFoto>> => {
    const { foto, lancamentoId, ...autor } = comando;
    const guardada = (await cofreFotos.lerDoEvento(autor.fazendaId, foto.eventoId)).find(({ id }) => id === foto.id);
    if (guardada === undefined || !fotoComErroDefinitivo(guardada)) return falha({ codigo: 'foto_sem_defeito' });
    const fila = await doCampo.cofre.lerFila(autor.fazendaId);
    const original = respostaNaConta(fila.find(({ lancamento }) => lancamento.id === lancamentoId));
    if (original === null) return falha({ codigo: 'nao_encontrado' });
    const jaDescontada = fila.some(({ lancamento }) => lancamento.id === foto.id);
    if (!jaDescontada && original.quantidadeDeFotos !== undefined) {
      const payload = descontoNaFila(fila, original, autor.usuario.id);
      if (payload === null) return falha({ codigo: 'nao_encontrado' });
      const lancado = await lancar({ ...autor, fato: { tipo: 'roteiro_item', payload }, idReservado: foto.id });
      if (!lancado.ok) return lancado;
    }
    await cofreFotos.descartar(foto.id);
    return sucesso(null);
  };
}
