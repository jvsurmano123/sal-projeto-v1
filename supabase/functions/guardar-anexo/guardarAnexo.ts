import { esquemaDeGuardarAnexo, type AnexoGuardadoNaResposta, type GuardarAnexo } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { DespesasDoServidor } from '../_compartilhado/despesasDoServidor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

function bytesDoBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
}

export function definirGuardarAnexo(
  servidor: DespesasDoServidor,
): DefinicaoDaFuncao<GuardarAnexo, AnexoGuardadoNaResposta> {
  return {
    nome: 'guardar-anexo',
    entrada: esquemaDeGuardarAnexo,
    executar: async (entrada, { usuario }) => {
      const guardado = await servidor.guardarAnexo({
        usuarioId: usuario.id,
        anexoId: entrada.id,
        donoTipo: entrada.donoTipo,
        donoId: entrada.donoId,
        jpeg: bytesDoBase64(entrada.jpegBase64),
      });
      return guardado.ok ? sucesso(guardado.valor) : falha(falhaDoCasoDeUso(guardado.erro));
    },
  };
}
