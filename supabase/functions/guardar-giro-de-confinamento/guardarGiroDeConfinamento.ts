import { z } from 'zod';
import { autorizar, falha, sucesso, type Resultado } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { paraJson } from '../_compartilhado/paraJson.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';
import { abrirPedidoNaFazenda } from '../_compartilhado/documentosDoNucleo.ts';
import { comporDocumentosDoCliente } from '../_compartilhado/composicao.ts';

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const esquema = z.object({
  fazendaId: z.uuid(),
  giro: z.object({
    id: z.uuid().optional(),
    loteId: z.uuid().optional(),
    retiroId: z.uuid().optional(),
    currais: z.string().max(200).optional(),
    entrada: dia,
    saida: dia.optional(),
    cabecas: z.number().int().positive(),
    pesoEntradaKg: z.number().positive(),
    pesoSaidaKg: z.number().positive().optional(),
    nutricaoCabDia: z.number().min(0).optional(),
    operacionalCabDia: z.number().min(0).optional(),
    precoArrobaVenda: z.number().min(0).optional(),
    situacao: z.enum(['em-andamento', 'finalizado']),
  }),
});

type Entrada = z.infer<typeof esquema>;
type Saida = { readonly id: string };

export function definirGuardarGiroDeConfinamento(): DefinicaoDaFuncao<Entrada, Saida> {
  const { cliente, servidor } = comporDocumentosDoCliente();
  return {
    nome: 'guardar-giro-de-confinamento',
    entrada: esquema,
    executar: async (entrada, { usuario }): Promise<Resultado<Saida, FalhaNaFuncao>> => {
      const pedido = await abrirPedidoNaFazenda(servidor, usuario.id, entrada.fazendaId);
      if (!pedido.ok) return pedido;
      const autorizado = autorizar(pedido.valor.autor, { tipo: 'editar_pan' }, pedido.valor.fazenda);
      if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
      const salvo = await cliente.rpc('guardar_giro_de_confinamento', {
        p_fazenda_id: entrada.fazendaId,
        p_giro: paraJson(entrada.giro),
        p_autor_id: usuario.id,
      });
      if (salvo.error !== null) return falha(falhaNaFuncao('regra', { codigo: 'falha_ao_gravar_giro' }));
      return sucesso({ id: salvo.data });
    },
  };
}
