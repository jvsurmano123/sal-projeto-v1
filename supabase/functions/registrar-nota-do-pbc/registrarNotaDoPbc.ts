import { esquemaDeRegistrarNotaDoPbc, type NotaDoPbcRegistrada, type RegistrarNotaDoPbc } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDasNotasDoPbc } from '../_compartilhado/pbc.ts';

export function definirRegistrarNotaDoPbc(
  servidor: ServidorDasNotasDoPbc,
): DefinicaoDaFuncao<RegistrarNotaDoPbc, NotaDoPbcRegistrada> {
  return {
    nome: 'registrar-nota-do-pbc',
    entrada: esquemaDeRegistrarNotaDoPbc,
    executar: async (pedido, { usuario, log }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const gravada = await servidor.casosDeUsoDoComando().registrarNotaDoPbc({ ...pedido, usuario: autor });
      if (!gravada.ok) return falha(falhaDoCasoDeUso(gravada.erro));
      log.com({ fazendaId: pedido.fazendaId }).informar(`nota ${gravada.valor.visibilidade} registrada no PBC`);
      return sucesso({ ...gravada.valor });
    },
  };
}
