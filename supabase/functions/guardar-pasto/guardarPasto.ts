import { esquemaDeGuardarPasto, type GuardarPasto, type PastoGravado } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDoCadastroDosPastos } from '../_compartilhado/cadastroDosPastos.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirGuardarPasto(
  servidor: ServidorDoCadastroDosPastos,
): DefinicaoDaFuncao<GuardarPasto, PastoGravado> {
  return {
    nome: 'guardar-pasto',
    entrada: esquemaDeGuardarPasto,
    executar: async ({ modo, ...comando }, { usuario, log }) => {
      const pedido = { usuario: await servidor.lerUsuarioParaAutorizar(usuario.id), ...comando };
      const guardado =
        modo === 'cadastrar'
          ? await servidor.cadastrarPasto(comando.pastoId)(pedido)
          : await servidor.alterarCadastroDoPasto(pedido);
      if (!guardado.ok) return falha(falhaDoCasoDeUso(guardado.erro));
      const { fazendaId, pastoId, retiroId, nome, areaFormada, areaCalculada, valeACalculada, registradoEm } =
        guardado.valor;
      log.com({ fazendaId }).informar(`cadastro de pasto: ${modo}`);
      return sucesso({
        fazendaId,
        pastoId,
        retiroId,
        nome,
        areaFormada,
        areaCalculada,
        valeACalculada,
        registradoEm: new Date(registradoEm).toISOString(),
      });
    },
  };
}
