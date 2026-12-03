import { z } from 'zod';

export const esquemaDeErroDaFuncao = z.strictObject({
  codigo: z.string().min(1),
  campo: z.string().min(1).optional(),
  detalhe: z.string().min(1).optional(),
});

export const esquemaDeFalhaDaFuncao = z.strictObject({
  ok: z.literal(false),
  erros: z.array(esquemaDeErroDaFuncao).min(1),
});

export function esquemaDeRespostaDaFuncao<Dados extends z.ZodType>(dados: Dados) {
  return z.discriminatedUnion('ok', [z.strictObject({ ok: z.literal(true), dados }), esquemaDeFalhaDaFuncao]);
}

export const esquemaDaRespostaSemDetalhe = esquemaDeRespostaDaFuncao(z.unknown());

export type ErroDaFuncao = z.infer<typeof esquemaDeErroDaFuncao>;

export type FalhaDaFuncao = z.infer<typeof esquemaDeFalhaDaFuncao>;

export type SucessoDaFuncao<Dados> = { readonly ok: true; readonly dados: Dados };

export type RespostaDaFuncao<Dados> = SucessoDaFuncao<Dados> | FalhaDaFuncao;

export type EsquemaDeEntrada<Entrada> = z.ZodType<Entrada>;

export function errosDaEntradaInvalida(erro: z.ZodError): [ErroDaFuncao, ...ErroDaFuncao[]] {
  const [primeiro, ...demais] = erro.issues.map(erroDoProblema);
  return primeiro ? [primeiro, ...demais] : [{ codigo: 'entrada_invalida' }];
}

function erroDoProblema(problema: z.core.$ZodIssue): ErroDaFuncao {
  const campo = problema.path.map(String).join('.');
  return campo
    ? { codigo: 'campo_invalido', campo, detalhe: problema.code }
    : { codigo: 'entrada_invalida', detalhe: problema.code };
}
