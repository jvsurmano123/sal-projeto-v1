import { esquemaDoPedidoDeCapatazes, type CapatazesGravados, type PedidoDeCapatazes } from '@central/contratos';
import { autorizar, conferirCapatazesDoRetiro, falha, sucesso } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from '../_compartilhado/autenticacao.ts';
import type { ServidorDosCapatazes } from '../_compartilhado/estruturaDaFazenda.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirDefinirCapatazes(
  servidor: ServidorDosCapatazes,
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
): DefinicaoDaFuncao<PedidoDeCapatazes, CapatazesGravados> {
  return {
    nome: 'definir-capatazes',
    entrada: esquemaDoPedidoDeCapatazes,
    executar: async ({ id, comando }, { usuario, log }) => {
      const autor = await lerUsuarioParaAutorizar(usuario.id);
      const permitido = autorizar(autor, { tipo: 'cadastrar_pasto' }, { id: comando.fazendaId });
      if (!permitido.ok) return falha(falhaDoCasoDeUso(permitido.erro));
      const pessoas = await servidor.lerPessoas(comando.fazendaId);
      if (!pessoas.ok) return falha(falhaDoCasoDeUso(pessoas.erro));
      const conferido = conferirCapatazesDoRetiro(pessoas.valor, comando.usuarioIds);
      if (!conferido.ok) return falha(falhaDoCasoDeUso(conferido.erro));
      const gravado = await servidor.definir({
        retiroId: id,
        fazendaId: comando.fazendaId,
        autorId: usuario.id,
        usuarioIds: conferido.valor,
      });
      if (!gravado.ok) return falha(falhaDoCasoDeUso(gravado.erro));
      log.com({ fazendaId: comando.fazendaId }).informar('capatazes do retiro definidos');
      return sucesso(gravado.valor);
    },
  };
}
