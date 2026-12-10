import { esquemaDeRegistrarChuva, type ChuvaRegistrada, type RegistrarChuva } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDaPastagemExtra } from '../_compartilhado/pastagemExtra.ts';

export function definirRegistrarChuva(
  servidor: ServidorDaPastagemExtra,
): DefinicaoDaFuncao<RegistrarChuva, ChuvaRegistrada> {
  return {
    nome: 'registrar-chuva',
    entrada: esquemaDeRegistrarChuva,
    executar: async ({ chave, ...comando }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const casos = servidor.casosDeUsoDoComando(chave);
      const registrada = await casos.registrarChuva({ ...comando, chave, autorId: autor.id, usuario: autor });
      if (!registrada.ok) return falha(falhaDoCasoDeUso(registrada.erro));
      const { fazendaId, dia, registradaEm } = registrada.valor;
      return sucesso({ fazendaId, dia, registradaEm });
    },
  };
}
