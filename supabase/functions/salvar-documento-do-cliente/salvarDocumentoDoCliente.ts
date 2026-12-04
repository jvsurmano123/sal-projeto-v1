import { autorizar, falha, type AcaoNaFazenda } from '@central/dominio';
import { z } from 'zod';
import type {
  GravacaoDoDocumentoDoCliente,
  ServidorDoDocumentoDoCliente,
} from '../_compartilhado/documentoDoCliente.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

const TIPOS = ['plano_tatico', 'metas', 'tabela_precos', 'projecao_rebanho'] as const;

const esquema = z
  .strictObject({
    fazendaId: z.uuid(),
    tipo: z.enum(TIPOS),
    ano: z.number().int().min(2000).max(2100).nullable(),
    acao: z.enum(['rascunho', 'publicar']),
    revisao: z.number().int().min(0).optional(),
    entrada: z.record(z.string(), z.json()),
  })
  .superRefine((pedido, contexto) => {
    if (pedido.tipo === 'projecao_rebanho' && pedido.ano === null) {
      contexto.addIssue({ code: 'custom', path: ['ano'], message: 'ano_obrigatorio' });
    }
  });

type Pedido = z.infer<typeof esquema>;

const ACAO: Readonly<Record<Pedido['tipo'], { rascunho: AcaoNaFazenda; publicar: AcaoNaFazenda }>> = {
  plano_tatico: { rascunho: { tipo: 'editar_pan' }, publicar: { tipo: 'publicar_pan' } },
  metas: { rascunho: { tipo: 'editar_pan' }, publicar: { tipo: 'publicar_pan' } },
  tabela_precos: {
    rascunho: { tipo: 'completar_preco_da_entrada' },
    publicar: { tipo: 'completar_preco_da_entrada' },
  },
  projecao_rebanho: { rascunho: { tipo: 'editar_pan' }, publicar: { tipo: 'publicar_pan' } },
};

export function definirSalvarDocumentoDoCliente(
  servidor: ServidorDoDocumentoDoCliente,
): DefinicaoDaFuncao<Pedido, GravacaoDoDocumentoDoCliente> {
  return {
    nome: 'salvar-documento-do-cliente',
    entrada: esquema,
    executar: async (pedido, { usuario, log }) => {
      const [autor, fazenda] = await Promise.all([
        servidor.lerUsuarioParaAutorizar(usuario.id),
        servidor.lerFazenda(pedido.fazendaId),
      ]);
      if (fazenda === undefined) {
        return falha(falhaNaFuncao('sem_permissao', { codigo: 'sem_vinculo_com_a_fazenda' }));
      }
      const permitido = autorizar(autor, ACAO[pedido.tipo][pedido.acao], fazenda);
      if (!permitido.ok) return falha(falhaNaFuncao('sem_permissao', { codigo: permitido.erro.codigo }));
      const gravado = await servidor.gravar(pedido, {
        autorId: usuario.id,
        fuso: fazenda.fuso,
      });
      if (gravado.ok) log.com({ fazendaId: pedido.fazendaId }).informar(`documento ${pedido.tipo} gravado`);
      return gravado;
    },
  };
}
