import type { ItemDoCalendarioDaTelaDePlanos } from '@central/aplicacao';

const UNIDADES: readonly ItemDoCalendarioDaTelaDePlanos['unidadeDose'][] = ['ml', 'g', 'dose'];

function campo(objeto: unknown, nome: string): unknown {
  return typeof objeto === 'object' && objeto !== null
    ? Object.getOwnPropertyDescriptor(objeto, nome)?.value
    : undefined;
}

function itemDaEntrada(bruto: unknown): ItemDoCalendarioDaTelaDePlanos | undefined {
  const categoriaId = campo(bruto, 'categoriaId');
  const mes = campo(bruto, 'mes');
  const produtoId = campo(bruto, 'produtoId');
  const dose = campo(bruto, 'dose');
  const unidade = UNIDADES.find((conhecida) => conhecida === campo(bruto, 'unidadeDose'));
  const obrigatorio = campo(bruto, 'obrigatorio');
  if (typeof categoriaId !== 'string' || typeof produtoId !== 'string') return undefined;
  if (typeof mes !== 'number' || typeof dose !== 'number' || typeof obrigatorio !== 'boolean') return undefined;
  if (unidade === undefined) return undefined;
  return { categoriaId, mes, produtoId, dose, unidadeDose: unidade, obrigatorio };
}

export function itensDaEntradaDoCalendario(entrada: unknown): readonly ItemDoCalendarioDaTelaDePlanos[] | undefined {
  const itens = campo(entrada, 'itens');
  if (!Array.isArray(itens)) return undefined;
  const lidos: ItemDoCalendarioDaTelaDePlanos[] = [];
  for (const bruto of itens) {
    const item = itemDaEntrada(bruto);
    if (item === undefined) return undefined;
    lidos.push(item);
  }
  return lidos;
}
