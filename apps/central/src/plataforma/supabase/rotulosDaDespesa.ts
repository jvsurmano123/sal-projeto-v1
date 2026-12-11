import type { CategoriaDaDespesa } from '@central/dominio';
import type { LancamentoDeDespesa } from '../../funcionalidades/consultor/tipos.ts';

export const ROTULO_DA_CATEGORIA: Readonly<Record<CategoriaDaDespesa, LancamentoDeDespesa['tipo']>> = {
  km: 'Km (odômetro)',
  pedagio: 'Pedágio',
  hospedagem: 'Hospedagem',
  alimentacao: 'Alimentação',
  outra: 'Outra',
};

const ROTULOS_DAS_CATEGORIAS: ReadonlyMap<string, string> = new Map(Object.entries(ROTULO_DA_CATEGORIA));

export function rotuloDaCategoria(categoria: string): string {
  return ROTULOS_DAS_CATEGORIAS.get(categoria) ?? categoria;
}
