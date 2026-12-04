import { z } from 'zod';
import { id, idOuNulo, inteiro, quantidade, quantidadeOuNula, sexo, textoOuNulo } from './valores.ts';

const linhasQueSaem = z.array(z.strictObject({ composicaoId: id, cabecas: inteiro }));
const linhasQueMudam = z.array(z.strictObject({ composicaoId: id, cabecas: inteiro, categoriaParaId: id }));

export const esquemasDoRebanho = {
  nascimento: z.strictObject({
    loteId: id,
    linhas: z.array(z.strictObject({ sexo, racaId: idOuNulo, racaFazendaId: idOuNulo, cabecas: inteiro })),
    observacao: textoOuNulo,
  }),
  morte: z.strictObject({
    loteId: id,
    composicaoId: id,
    cabecas: inteiro,
    causaId: id,
    descricao: textoOuNulo,
    observacao: textoOuNulo,
  }),
  pesagem: z.strictObject({
    loteId: id,
    linhas: z.array(z.strictObject({ composicaoId: id, pesoMedioKg: quantidade, animaisPesados: inteiro })),
  }),
  desmama: z.strictObject({
    loteId: id,
    loteDestinoId: idOuNulo,
    novoNome: textoOuNulo.optional(),
    linhas: linhasQueMudam,
  }),
  mudanca_categoria: z.strictObject({ loteId: id, linhas: linhasQueMudam }),
  transferencia: z.strictObject({
    loteId: id,
    destinos: z.array(
      z.strictObject({ pastoId: id, juntarComLoteId: idOuNulo, novoNome: textoOuNulo, linhas: linhasQueSaem }),
    ),
  }),
  compra: z.strictObject({
    loteId: idOuNulo,
    novoNome: textoOuNulo,
    pastoId: id,
    linhas: z.array(
      z.strictObject({
        categoriaId: id,
        sexo,
        era: z.iso.date(),
        racaId: idOuNulo,
        racaFazendaId: idOuNulo,
        cabecas: inteiro,
        pesoMedioKg: quantidadeOuNula,
      }),
    ),
    gta: textoOuNulo,
  }),
  venda: z.strictObject({ loteId: id, linhas: linhasQueSaem, pesoVivoKg: quantidadeOuNula, gta: textoOuNulo }),
  abate: z.strictObject({
    loteId: id,
    linhas: linhasQueSaem,
    pesoVivoKg: quantidade,
    pesoCarcacaKg: quantidade,
    gta: textoOuNulo,
  }),
};
