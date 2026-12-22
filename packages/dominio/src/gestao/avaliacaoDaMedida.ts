import { LIMITE_DA_MEDIDA, LIMITES_DA_ESCALA, type AlvoDaMedida, type MedidaDoItem } from '../padroes/medidaDoItem.ts';
import type { SimOuNao } from '../padroes/padroesDocumentais.ts';
import type { MedidaRespondida } from './respostaDoItem.ts';

export type ResultadoDaMedida = 'sem_alvo' | 'no_alvo' | 'abaixo_do_alvo' | 'acima_do_alvo';

export type MedidaAvaliada = MedidaRespondida & { readonly resultado: ResultadoDaMedida };

export type SugestaoDaMedida = { readonly situacao: 'atencao'; readonly gerarAcao: boolean };

export type AvaliacaoDasMedidas = {
  readonly medidas: ReadonlyArray<MedidaAvaliada>;
  readonly sugestao: SugestaoDaMedida | null;
};

export type ErroDaMedida =
  | { readonly codigo: 'item_sem_medida' }
  | { readonly codigo: 'medida_invalida'; readonly valor: number }
  | { readonly codigo: 'medida_fora_da_escala'; readonly valor: number }
  | { readonly codigo: 'pasto_obrigatorio' }
  | { readonly codigo: 'medida_repetida'; readonly pastoId: string | null };

export const PALAVRA_DO_RESULTADO: Readonly<Record<Exclude<ResultadoDaMedida, 'sem_alvo' | 'no_alvo'>, string>> = {
  abaixo_do_alvo: 'Abaixo do alvo',
  acima_do_alvo: 'Acima do alvo',
};

function resultadoDaMedida(alvo: AlvoDaMedida | null, valor: number): ResultadoDaMedida {
  if (alvo === null) return 'sem_alvo';
  if (alvo.sentido === 'minimo') return valor < alvo.valor ? 'abaixo_do_alvo' : 'no_alvo';
  return valor > alvo.valor ? 'acima_do_alvo' : 'no_alvo';
}

export function avaliarMedidas(
  item: { readonly medida: MedidaDoItem | null; readonly sugereAcao: SimOuNao },
  respondidas: ReadonlyArray<MedidaRespondida>,
): AvaliacaoDasMedidas {
  const alvo = item.medida?.alvo ?? null;
  const medidas = respondidas.map((medida) => ({ ...medida, resultado: resultadoDaMedida(alvo, medida.valor) }));
  const foraDoAlvo = medidas.some(({ resultado }) => resultado === 'abaixo_do_alvo' || resultado === 'acima_do_alvo');
  return { medidas, sugestao: foraDoAlvo ? { situacao: 'atencao', gerarAcao: item.sugereAcao === 'sim' } : null };
}

function ehNumeroDeMedida(valor: number): boolean {
  return Number.isFinite(valor) && valor >= 0 && valor < LIMITE_DA_MEDIDA;
}

function erroDoValor(medida: MedidaDoItem, { pastoId, valor }: MedidaRespondida): ErroDaMedida | null {
  if (!ehNumeroDeMedida(valor)) return { codigo: 'medida_invalida', valor };
  const naEscala = Number.isInteger(valor) && valor <= LIMITES_DA_ESCALA.maximo;
  if (medida.forma === 'escala' && !naEscala) return { codigo: 'medida_fora_da_escala', valor };
  return medida.forma === 'por_pasto' && pastoId === null ? { codigo: 'pasto_obrigatorio' } : null;
}

export function erroDasMedidas(
  medida: MedidaDoItem | null,
  respondidas: ReadonlyArray<MedidaRespondida>,
): ErroDaMedida | null {
  if (respondidas.length === 0) return null;
  if (medida === null) return { codigo: 'item_sem_medida' };
  const pastos = respondidas.map(({ pastoId }) => (medida.forma === 'por_pasto' ? pastoId : null));
  const repetido = pastos.find((pastoId, posicao) => pastos.indexOf(pastoId) !== posicao);
  if (repetido !== undefined) return { codigo: 'medida_repetida', pastoId: repetido };
  return respondidas.map((respondida) => erroDoValor(medida, respondida)).find((erro) => erro !== null) ?? null;
}
