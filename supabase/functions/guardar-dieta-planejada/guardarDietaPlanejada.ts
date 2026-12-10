import { z } from 'zod';
import { autorizar, falha, sucesso, validarDietaPlanejada } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDaProjecaoDoCliente } from '../_compartilhado/projecoesDoCliente.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

const esquema = z.object({
  fazendaId: z.uuid(),
  conteudo: z.record(z.string(), z.unknown()),
});

type Entrada = z.infer<typeof esquema>;
type Saida = { readonly versao: number };

export function definirGuardarDietaPlanejada(
  servidor: ServidorDaProjecaoDoCliente<number>,
): DefinicaoDaFuncao<Entrada, Saida> {
  return {
    nome: 'guardar-dieta-planejada',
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
      const dieta = validarDietaPlanejada(entrada.conteudo);
      if (!dieta.ok) return falha(falhaNaFuncao('regra', { codigo: dieta.erro.codigo }));
      const gravado = await servidor.gravar({
        fazendaId: entrada.fazendaId,
        conteudo: entrada.conteudo,
        autorId: usuario.id,
      });
      if (!gravado.ok) return gravado;
      return sucesso({ versao: gravado.valor });
    },
  };
}
