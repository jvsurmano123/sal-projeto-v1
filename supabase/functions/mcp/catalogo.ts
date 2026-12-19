import type { LeiturasDoAgente } from '../_compartilhado/agente.ts';
import { ferramentasComuns } from './comuns.ts';
import { ferramentasGenericas } from './genericas.ts';
import { ligarFerramenta, type FerramentaDaFuncao } from './ferramentaDaFuncao.ts';
import type { FerramentaDoAgente } from './ferramentas.ts';

export type FontesDoCatalogo = {
  readonly leituras: LeiturasDoAgente;
  readonly funcoes: ReadonlyArray<FerramentaDaFuncao>;
};

export function montarCatalogo(fontes: FontesDoCatalogo): ReadonlyArray<FerramentaDoAgente> {
  const catalogo = [
    ...ferramentasComuns(fontes.leituras),
    ...ferramentasGenericas(fontes.leituras),
    ...fontes.funcoes.map(ligarFerramenta),
  ];
  const nomes = new Set(catalogo.map((ferramenta) => ferramenta.nome));
  if (nomes.size !== catalogo.length) throw new Error('catálogo do MCP com ferramenta repetida');
  return catalogo;
}
