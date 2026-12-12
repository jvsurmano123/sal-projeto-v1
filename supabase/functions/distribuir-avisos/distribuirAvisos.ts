import { z } from 'zod';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncaoSemUsuario } from '../_compartilhado/manipuladorSemUsuario.ts';
import type { ServidorDosAvisos } from '../_compartilhado/avisos.ts';

const esquemaDaEntrada = z.strictObject({ resumo: z.boolean().optional() });

export const esquemaDaDistribuicao = z.strictObject({
  avisos: z.number().int().nonnegative(),
  emails: z.number().int().nonnegative(),
  pushes: z.number().int().nonnegative(),
  semCota: z.number().int().nonnegative(),
  descartados: z.number().int().nonnegative(),
  falhas: z.number().int().nonnegative(),
});

export type DistribuicaoDeAvisos = z.infer<typeof esquemaDaDistribuicao>;

export function definirDistribuirAvisos(
  servidor: ServidorDosAvisos,
): DefinicaoDaFuncaoSemUsuario<z.infer<typeof esquemaDaEntrada>, DistribuicaoDeAvisos> {
  return {
    nome: 'distribuir-avisos',
    entrada: esquemaDaEntrada,
    executar: async (entrada, { log }) => {
      const resultado = entrada.resumo === true ? await servidor.resumir() : await servidor.distribuir();
      if (!resultado.ok) return falha(falhaDoCasoDeUso(resultado.erro));
      log.informar(
        `avisos distribuídos: ${String(resultado.valor.avisos)} avisos, ${String(resultado.valor.emails)} e-mails e ${String(resultado.valor.pushes)} pushes`,
      );
      return sucesso(resultado.valor);
    },
  };
}
