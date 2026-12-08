import { z } from 'zod';
import { autorizar, falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDaProjecaoDoCliente } from '../_compartilhado/projecoesDoCliente.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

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

export function definirGuardarGiroDeConfinamento(
  servidor: ServidorDaProjecaoDoCliente<string>,
): DefinicaoDaFuncao<Entrada, Saida> {
  return {
    nome: 'guardar-giro-de-confinamento',
    entrada: esquema,
    executar: async (entrada, { usuario }) => {
      const [autor, fazenda] = await Promise.all([
        servidor.lerUsuarioParaAutorizar(usuario.id),
        servidor.lerFazenda(entrada.fazendaId),
      ]);
      if (fazenda === undefined) {
        return falha(falhaNaFuncao('sem_permissao', { codigo: 'sem_vinculo_com_a_fazenda' }));
      }
      const autorizado = autorizar(autor, { tipo: 'editar_pan' }, fazenda);
      if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
      const gravado = await servidor.gravar({
        fazendaId: entrada.fazendaId,
        conteudo: entrada.giro,
        autorId: usuario.id,
      });
      if (!gravado.ok) return gravado;
      return sucesso({ id: gravado.valor });
    },
  };
}
