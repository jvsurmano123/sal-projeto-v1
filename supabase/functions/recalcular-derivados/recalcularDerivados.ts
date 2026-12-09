import { z } from 'zod';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncaoSemUsuario } from '../_compartilhado/manipuladorSemUsuario.ts';
import type { ServidorDoMotorDeDerivados } from '../_compartilhado/motorDeDerivados.ts';

const esquemaDaEntrada = z.strictObject({ fazendaId: z.uuid() });

export const esquemaDoRecalculoDosDerivados = z.strictObject({
  fazendaId: z.uuid(),
  alertasAbertos: z.number().int().nonnegative(),
  alertasFechados: z.number().int().nonnegative(),
  fatosRegistrados: z.number().int().nonnegative(),
});

export type RecalculoDosDerivados = z.infer<typeof esquemaDoRecalculoDosDerivados>;

export function definirRecalcularDerivados(
  servidor: ServidorDoMotorDeDerivados,
): DefinicaoDaFuncaoSemUsuario<z.infer<typeof esquemaDaEntrada>, RecalculoDosDerivados> {
  return {
    nome: 'recalcular-derivados',
    entrada: esquemaDaEntrada,
    executar: async (entrada, { log }) => {
      const resultado = await servidor.recalcularDerivados(entrada);
      if (!resultado.ok) return falha(falhaDoCasoDeUso(resultado.erro));
      log.com({ fazendaId: entrada.fazendaId }).informar('derivados recalculados');
      return sucesso(resultado.valor);
    },
  };
}
