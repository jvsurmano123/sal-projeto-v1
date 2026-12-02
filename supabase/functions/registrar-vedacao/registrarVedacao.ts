import { esquemaDeRegistrarVedacao, type RegistrarVedacao, type VedacaoRegistrada } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDoCadastroDoNucleo } from '../_compartilhado/cadastroDoNucleo.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirRegistrarVedacao(
  servidor: ServidorDoCadastroDoNucleo,
): DefinicaoDaFuncao<RegistrarVedacao, VedacaoRegistrada> {
  return {
    nome: 'registrar-vedacao',
    entrada: esquemaDeRegistrarVedacao,
    executar: async ({ chave, ...comando }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const registrada = await servidor.casosDeUsoDoComando(chave).registrarVedacao({ usuario: autor, ...comando });
      if (!registrada.ok) return falha(falhaDoCasoDeUso(registrada.erro));
      const { fazendaId, pastoId, vedacao, motivo, autorId, registradaEm } = registrada.valor;
      return sucesso({
        fazendaId,
        pastoId,
        inicio: vedacao.inicio,
        fim: vedacao.fim,
        motivo,
        autorId,
        registradaEm: new Date(registradaEm).toISOString(),
      });
    },
  };
}
