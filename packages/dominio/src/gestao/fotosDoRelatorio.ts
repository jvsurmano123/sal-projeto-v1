import type { SituacaoDoItem } from './respostaDoItem.ts';
import { fotosQueContam, type ItemDoRoteiro } from './roteiroDaVisita.ts';

export const TIPO_DO_EVENTO_COM_FOTO_DO_RELATORIO = 'roteiro_item';
export const LADO_DA_FOTO_NO_RELATORIO = 1200;
export const LADO_MINIMO_DA_FOTO_NO_RELATORIO = 1000;
export const BYTES_DA_FOTO_NO_RELATORIO = 480_000;
export const FOTOS_POR_LINHA_NO_RELATORIO = 2;

export type FotoDaVisita = {
  readonly id: string;
  readonly eventoId: string;
  readonly tipoDoEvento: string;
  readonly itemId: string | null;
  readonly caminho: string;
};

export type EscolhaDeFoto = { readonly fotoId: string; readonly vai: boolean };

export type FotoNoRelatorio = Pick<FotoDaVisita, 'id' | 'caminho'> & { readonly vai: boolean };

export function podeIrNoRelatorio({ tipoDoEvento, itemId }: Pick<FotoDaVisita, 'tipoDoEvento' | 'itemId'>): boolean {
  return tipoDoEvento === TIPO_DO_EVENTO_COM_FOTO_DO_RELATORIO && itemId !== null;
}

export function fotosDoItem(
  item: { readonly itemId: string | null; readonly situacao: SituacaoDoItem | null },
  fotos: ReadonlyArray<FotoDaVisita>,
  escolhas: ReadonlyArray<EscolhaDeFoto>,
): ReadonlyArray<FotoNoRelatorio> {
  const marcada = item.situacao === 'atencao' || item.situacao === 'problema';
  return fotos
    .filter((foto) => podeIrNoRelatorio(foto) && foto.itemId === item.itemId)
    .map(({ id, caminho }) => ({ id, caminho, vai: escolhas.find(({ fotoId }) => fotoId === id)?.vai ?? marcada }));
}

export function fotosNoCelular(roteiro: ReadonlyArray<ItemDoRoteiro>, fotos: ReadonlyArray<FotoDaVisita>): number {
  return roteiro.reduce((faltam, item) => {
    const { doCelular } = item;
    const tiradas = fotosQueContam(item);
    if (doCelular === undefined || tiradas === null) return faltam;
    const recebidas = fotos.filter((foto) => podeIrNoRelatorio(foto) && foto.itemId === doCelular.itemId).length;
    return faltam + Math.max(0, tiradas - recebidas);
  }, 0);
}
