import { esquemaDeEditarPadrao, type EditarPadrao, type RascunhoDoPadrao } from '@central/contratos';
import { falha, sucesso, versaoVigente } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDosPadroesMaxima } from '../_compartilhado/padroesMaxima.ts';

export function definirEditarPadrao(
  servidor: ServidorDosPadroesMaxima,
): DefinicaoDaFuncao<EditarPadrao, RascunhoDoPadrao> {
  return {
    nome: 'editar-padrao',
    entrada: esquemaDeEditarPadrao,
    executar: async ({ padrao }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const editado = await servidor.casosDeUsoDoAutor(usuario.id).editarPadraoDeManejo({ usuario: autor, padrao });
      if (!editado.ok) return falha(falhaDoCasoDeUso(editado.erro));
      return sucesso({
        versaoVigente: versaoVigente(editado.valor)?.numero ?? null,
        baseadoNa: editado.valor.rascunho?.baseadoNa ?? null,
        padrao,
      });
    },
  };
}
