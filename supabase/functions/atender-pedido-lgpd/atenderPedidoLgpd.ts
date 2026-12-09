import type { PedidoLgpd, PedidoLgpdNaResposta } from '@central/contratos';
import { esquemaDeAtenderPedidoLgpd } from '@central/contratos';
import { autorizar, falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { PedidoLgpdNaResposta as Resposta } from '@central/contratos';
import type { ServidorDosPedidosLgpd } from '../_compartilhado/pedidosLgpd.ts';

type Vinculo = { readonly papel: string; readonly perfil?: string };

function ehAdminDaFazenda(vinculo: Vinculo): boolean {
  return vinculo.papel === 'dono_cliente' || (vinculo.papel === 'usuario_fazenda' && vinculo.perfil === 'admin');
}

function registrar(
  servidor: ServidorDosPedidosLgpd,
  pedido: Extract<PedidoLgpd, { acao: 'registrar' }>,
  usuarioId: string,
) {
  return servidor.registrar(pedido, usuarioId);
}

async function atender(
  servidor: ServidorDosPedidosLgpd,
  pedidoId: string,
  usuarioId: string,
): Promise<
  { readonly ok: true; readonly valor: Resposta } | { readonly ok: false; readonly erro: { codigo: string } }
> {
  const lido = await servidor.lerPedido(pedidoId);
  if (!lido.ok) return { ok: false, erro: lido.erro };
  if (lido.valor.titularId === usuarioId) return { ok: false, erro: { codigo: 'acao_fora_do_perfil' } };
  const autor = await servidor.lerUsuarioParaAutorizar(usuarioId);
  const autorizado = autorizar(autor, { tipo: 'ver_a_fazenda' }, { id: lido.valor.fazendaId });
  if (!autorizado.ok) return { ok: false, erro: autorizado.erro };
  if (!ehAdminDaFazenda(autorizado.valor.vinculo)) return { ok: false, erro: { codigo: 'acao_fora_do_perfil' } };
  const atendido = await servidor.atender(pedidoId, usuarioId);
  if (!atendido.ok) return { ok: false, erro: atendido.erro };
  return {
    ok: true,
    valor: {
      pedidoId: atendido.valor.pedidoId,
      situacao: 'atendido',
      prazoEm: atendido.valor.prazoEm,
      resumo: atendido.valor.resumo,
    },
  };
}

export function definirAtenderPedidoLgpd(
  servidor: ServidorDosPedidosLgpd,
): DefinicaoDaFuncao<PedidoLgpd, PedidoLgpdNaResposta> {
  return {
    nome: 'atender-pedido-lgpd',
    entrada: esquemaDeAtenderPedidoLgpd,
    executar: async (pedido, { usuario, log }) => {
      if (pedido.acao === 'registrar') {
        const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
        const autorizado = autorizar(autor, { tipo: 'ver_a_fazenda' }, { id: pedido.fazendaId });
        if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
        const registrado = await registrar(servidor, pedido, usuario.id);
        if (!registrado.ok) return falha(falhaDoCasoDeUso(registrado.erro));
        log.com({ fazendaId: pedido.fazendaId }).informar('pedido LGPD registrado');
        return sucesso({ ...registrado.valor, situacao: 'aberto', resumo: '' });
      }
      const atendido = await atender(servidor, pedido.pedidoId, usuario.id);
      if (!atendido.ok) return falha(falhaDoCasoDeUso(atendido.erro));
      log.informar('pedido LGPD atendido');
      return sucesso(atendido.valor);
    },
  };
}
