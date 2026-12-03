import { esquemaDeInativarPastos, type InativarPastos, type PastosInativados } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDoCadastroDosPastos } from '../_compartilhado/cadastroDosPastos.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirInativarPastos(
  servidor: ServidorDoCadastroDosPastos,
): DefinicaoDaFuncao<InativarPastos, PastosInativados> {
  return {
    nome: 'inativar-pastos',
    entrada: esquemaDeInativarPastos,
    executar: async (comando, { usuario, log }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const inativado = await servidor.inativarPastos({ usuario: autor, ...comando });
      if (!inativado.ok) return falha(falhaDoCasoDeUso(inativado.erro));
      const { fazendaId, pastoIds, inativadosEm } = inativado.valor;
      log.com({ fazendaId }).informar('pastos inativados');
      return sucesso({ fazendaId, pastoIds: [...pastoIds], inativadosEm: new Date(inativadosEm).toISOString() });
    },
  };
}
