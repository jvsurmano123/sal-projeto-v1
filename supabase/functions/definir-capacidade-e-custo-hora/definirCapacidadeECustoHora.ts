import {
  esquemaDoPedidoDeCapacidadeECustoHora,
  type CapacidadeECustoHoraGravados,
  type PedidoDeCapacidadeECustoHora,
} from '@central/contratos';
import { conferirDefinicaoDaCapacidadeECustoHora, falha, sucesso } from '@central/dominio';
import type { ServidorDaCapacidadeECustoHora } from '../_compartilhado/capacidadeECustoHora.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirCapacidadeECustoHora(
  servidor: ServidorDaCapacidadeECustoHora,
): DefinicaoDaFuncao<PedidoDeCapacidadeECustoHora, CapacidadeECustoHoraGravados> {
  return {
    nome: 'definir-capacidade-e-custo-hora',
    entrada: esquemaDoPedidoDeCapacidadeECustoHora,
    executar: async ({ chave, id, comando }, { usuario, log }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const conferido = conferirDefinicaoDaCapacidadeECustoHora(autor.equipeMaxima, comando);
      if (!conferido.ok) return falha(falhaDoCasoDeUso(conferido.erro));
      const gravado = await servidor.definir({
        chave,
        autorId: usuario.id,
        consultorId: id,
        tipo: comando.tipo,
        valor: comando.valor,
        vigenteDesde: comando.vigenteDesde,
      });
      if (!gravado.ok) return falha(falhaDoCasoDeUso(gravado.erro));
      log.informar(comando.tipo === 'capacidade' ? 'capacidade-alvo definida' : 'custo-hora definido');
      return sucesso(gravado.valor);
    },
  };
}
