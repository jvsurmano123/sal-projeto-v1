import { sucesso } from '@central/dominio';
import { fusoDeTeste } from '@central/dominio/testes';
import type { PedidoDeGravacaoDoCliente, ServidorDoDocumentoDoCliente } from '../documentoDoCliente.ts';
import { CONSULTOR_RESPONSAVEL, FAZENDA_QUE_NAO_EXISTE, type PerfilDeTeste } from './documentosEmMemoria.ts';

export function montarServidorDoDocumentoEmMemoria(perfilInicial: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const gravacoes: PedidoDeGravacaoDoCliente[] = [];
  const estado = { perfil: perfilInicial, gravacoes };
  const servidor: ServidorDoDocumentoDoCliente = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...estado.perfil }),
    lerFazenda: (fazendaId) =>
      Promise.resolve(
        fazendaId === FAZENDA_QUE_NAO_EXISTE ? undefined : { id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') },
      ),
    gravar: (pedido) => {
      estado.gravacoes.push(pedido);
      return Promise.resolve(sucesso({ versao: pedido.revisao ?? 1, publicada: pedido.acao === 'publicar' }));
    },
  };
  return {
    servidor,
    gravacoes: estado.gravacoes,
    trocarPerfil: (novo: PerfilDeTeste) => {
      estado.perfil = novo;
    },
  };
}
