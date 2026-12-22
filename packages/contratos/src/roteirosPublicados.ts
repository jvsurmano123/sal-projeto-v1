import type { ConteudoDoRoteiroDeVisita, ItemDoRoteiroDeVisita, RoteiroPublicado } from '@central/dominio';
import { z } from 'zod';
import { esquemaDoRoteiroDeVisita } from './padroesDocumentais.ts';

const MEIA_NOITE_EM_CUIABA = 'T00:00:00-04:00';

const linha = z.object({
  versaoId: z.string(),
  numero: z.number().int(),
  publicadoEm: z.string(),
  vigenteDesde: z.string(),
  conteudo: esquemaDoRoteiroDeVisita,
});

export function valeDesdeQuando(publicadoEm: string, vigenteDesde: string): number {
  return Math.max(Date.parse(publicadoEm), Date.parse(`${vigenteDesde}${MEIA_NOITE_EM_CUIABA}`));
}

export const esquemaDosRoteirosPublicados = z.array(z.unknown()).transform((linhas): ReadonlyArray<RoteiroPublicado> =>
  linhas.flatMap((crua) => {
    const lida = linha.safeParse(crua);
    if (!lida.success) return [];
    const { versaoId, numero, publicadoEm, vigenteDesde, conteudo } = lida.data;
    return [{ versaoId, numero, valeDesde: valeDesdeQuando(publicadoEm, vigenteDesde), conteudo }];
  }),
);

function semMedida(item: ItemDoRoteiroDeVisita): Omit<ItemDoRoteiroDeVisita, 'medida'> {
  const { id, pergunta, tipo, detalheDoTipo, marca, sugereAcao, fotoObrigatoria, recomendacaoLigada } = item;
  return { id, pergunta, tipo, detalheDoTipo, marca, sugereAcao, fotoObrigatoria, recomendacaoLigada };
}

export function roteiroParaAparelhoAntigo(conteudo: ConteudoDoRoteiroDeVisita): ConteudoDoRoteiroDeVisita {
  return { ...conteudo, secoes: conteudo.secoes.map((secao) => ({ ...secao, itens: secao.itens.map(semMedida) })) };
}
