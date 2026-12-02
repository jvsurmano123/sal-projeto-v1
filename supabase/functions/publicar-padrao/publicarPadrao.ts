import { esquemaDePublicarPadrao, type PublicarPadrao, type VersaoPublicadaDoPadrao } from '@central/contratos';
import { criarFuso, ErroInterno, falha, sucesso, versaoVigente } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDosPadroesMaxima } from '../_compartilhado/padroesMaxima.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

export function definirPublicarPadrao(
  servidor: ServidorDosPadroesMaxima,
): DefinicaoDaFuncao<PublicarPadrao, VersaoPublicadaDoPadrao> {
  return {
    nome: 'publicar-padrao',
    entrada: esquemaDePublicarPadrao,
    executar: async (entrada, { usuario }) => {
      const fuso = criarFuso(entrada.fuso);
      if (!fuso.ok) {
        return falha(
          falhaNaFuncao('entrada_invalida', { codigo: 'campo_invalido', campo: 'fuso', detalhe: fuso.erro.codigo }),
        );
      }
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const publicado = await servidor
        .casosDeUsoDoAutor(usuario.id)
        .publicarPadrao({ usuario: autor, fuso: fuso.valor });
      if (!publicado.ok) return falha(falhaDoCasoDeUso(publicado.erro));
      const vigente = versaoVigente(publicado.valor);
      if (vigente === undefined) throw new ErroInterno('publicação do padrão de manejo sem versão vigente');
      return sucesso({ versao: vigente.numero, vigenteDesde: vigente.vigenteDesde });
    },
  };
}
