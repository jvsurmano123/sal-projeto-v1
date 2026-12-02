import { esquemaDeEditarForrageiras, type EditarForrageiras, type RascunhoDasForrageiras } from '@central/contratos';
import { falha, sucesso, versaoVigente } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDosPadroesMaxima } from '../_compartilhado/padroesMaxima.ts';

export function definirEditarForrageiras(
  servidor: ServidorDosPadroesMaxima,
): DefinicaoDaFuncao<EditarForrageiras, RascunhoDasForrageiras> {
  return {
    nome: 'editar-forrageiras',
    entrada: esquemaDeEditarForrageiras,
    executar: async ({ tabela }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const editado = await servidor.casosDeUsoDoAutor(usuario.id).editarForrageiras({ usuario: autor, tabela });
      if (!editado.ok) return falha(falhaDoCasoDeUso(editado.erro));
      return sucesso({
        versaoVigente: versaoVigente(editado.valor)?.numero ?? null,
        baseadoNa: editado.valor.rascunho?.baseadoNa ?? null,
        tabela,
      });
    },
  };
}
