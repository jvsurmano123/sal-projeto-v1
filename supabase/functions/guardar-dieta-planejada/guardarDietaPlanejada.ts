import { z } from 'zod';
import { autorizar, falha, sucesso, type Resultado } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { paraJson } from '../_compartilhado/paraJson.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';
import { abrirPedidoNaFazenda } from '../_compartilhado/documentosDoNucleo.ts';
import { comporDocumentosDoCliente } from '../_compartilhado/composicao.ts';

const esquema = z.object({
  fazendaId: z.uuid(),
  conteudo: z.record(z.string(), z.unknown()),
});

type Entrada = z.infer<typeof esquema>;
type Saida = { readonly versao: number };

export function definirGuardarDietaPlanejada(): DefinicaoDaFuncao<Entrada, Saida> {
  const { cliente, servidor } = comporDocumentosDoCliente();
  return {
    nome: 'guardar-dieta-planejada',
    entrada: esquema,
    executar: async (entrada, { usuario }): Promise<Resultado<Saida, FalhaNaFuncao>> => {
      const pedido = await abrirPedidoNaFazenda(servidor, usuario.id, entrada.fazendaId);
      if (!pedido.ok) return pedido;
      const autorizado = autorizar(pedido.valor.autor, { tipo: 'editar_pan' }, pedido.valor.fazenda);
      if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
      const salvo = await cliente.rpc('guardar_dieta_planejada', {
        p_fazenda_id: entrada.fazendaId,
        p_conteudo: paraJson(entrada.conteudo),
        p_autor_id: usuario.id,
      });
      if (salvo.error !== null) return falha(falhaNaFuncao('regra', { codigo: 'falha_ao_gravar_dieta' }));
      return sucesso({ versao: salvo.data });
    },
  };
}
