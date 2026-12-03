import { esquemaDeGuardarFoto, type FotoGuardadaNaResposta, type GuardarFoto } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { ServidorDasFotos } from '../_compartilhado/fotosDoCampo.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

function bytesDoBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
}

export function definirGuardarFoto(servidor: ServidorDasFotos): DefinicaoDaFuncao<GuardarFoto, FotoGuardadaNaResposta> {
  return {
    nome: 'guardar-foto',
    entrada: esquemaDeGuardarFoto,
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
