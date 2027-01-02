import {
  esquemaDeGuardarFotoDoRelatorio,
  type FotoDoRelatorioGuardada,
  type GuardarFotoDoRelatorio,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { ServidorDasFotosDoRelatorio } from '../_compartilhado/fotosDoRelatorio.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

function bytesDoBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
}

export function definirGuardarFotoDoRelatorio(
  servidor: ServidorDasFotosDoRelatorio,
): DefinicaoDaFuncao<GuardarFotoDoRelatorio, FotoDoRelatorioGuardada> {
  return {
    nome: 'guardar-foto-do-relatorio',
    entrada: esquemaDeGuardarFotoDoRelatorio,
    executar: async ({ jpegBase64, ...foto }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const guardada = await servidor.guardarFoto({
        usuario: autor,
        foto: { ...foto, jpeg: bytesDoBase64(jpegBase64) },
      });
      return guardada.ok ? sucesso(guardada.valor) : falha(falhaDoCasoDeUso(guardada.erro));
    },
  };
}
