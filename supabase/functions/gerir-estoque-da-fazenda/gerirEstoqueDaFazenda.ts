import { z } from 'zod';
import { autorizar, falha, sucesso, type AcaoNaFazenda } from '@central/dominio';
import type { ServidorDoEstoqueDaFazenda } from '../_compartilhado/estoqueDaFazenda.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

const PRECO_MAXIMO_POR_KG = 10_000_000_000;

const esquema = z.discriminatedUnion('acao', [
  z.object({
    acao: z.literal('novo_insumo'),
    fazendaId: z.uuid(),
    codigo: z
      .string()
      .max(120)
      .regex(/^[a-z0-9_]+$/),
  }),
  z.object({
    acao: z.literal('preco_da_entrada'),
    fazendaId: z.uuid(),
    entradaEventoId: z.uuid(),
    precoKg: z.number().positive().lt(PRECO_MAXIMO_POR_KG),
  }),
]);

type Entrada = z.infer<typeof esquema>;
type Saida = { readonly insumoId: string } | { readonly entradaEventoId: string };

const ACOES_DO_PEDIDO = {
  novo_insumo: [{ tipo: 'lancar_entrada_e_baixa_de_insumo' }],
  preco_da_entrada: [{ tipo: 'lancar_entrada_e_baixa_de_insumo' }, { tipo: 'ver_valores_em_reais' }],
} as const satisfies Record<Entrada['acao'], readonly AcaoNaFazenda[]>;

export function definirGerirEstoqueDaFazenda(servidor: ServidorDoEstoqueDaFazenda): DefinicaoDaFuncao<Entrada, Saida> {
  return {
    nome: 'gerir-estoque-da-fazenda',
    entrada: esquema,
    executar: async (entrada, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      for (const acao of ACOES_DO_PEDIDO[entrada.acao]) {
        const autorizado = autorizar(autor, acao, { id: entrada.fazendaId });
        if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
      }
      if (entrada.acao === 'novo_insumo') {
        const criado = await servidor.criarInsumoDoCatalogo({
          fazendaId: entrada.fazendaId,
          codigo: entrada.codigo,
          autorId: usuario.id,
        });
        if (!criado.ok) return criado;
        return sucesso({ insumoId: criado.valor });
      }
      const completado = await servidor.completarPrecoDaEntrada({
        fazendaId: entrada.fazendaId,
        entradaEventoId: entrada.entradaEventoId,
        precoKg: entrada.precoKg,
        autorId: usuario.id,
      });
      if (!completado.ok) return completado;
      return sucesso({ entradaEventoId: entrada.entradaEventoId });
    },
  };
}
