import type { LeiturasDoAgente } from '../_compartilhado/agente.ts';
import { ferramentasComuns } from './comuns.ts';
import type { FerramentaDoAgente } from './ferramentas.ts';

export type FontesDoCatalogo = {
  readonly leituras: LeiturasDoAgente;
};

export function montarCatalogo(fontes: FontesDoCatalogo): ReadonlyArray<FerramentaDoAgente> {
  const catalogo = [...ferramentasComuns(fontes.leituras)];
  const nomes = new Set(catalogo.map((ferramenta) => ferramenta.nome));
  if (nomes.size !== catalogo.length) throw new Error('catálogo do MCP com ferramenta repetida');
  return catalogo;
}
