import {
  esquemaDeGuardarPdfDoContrato,
  type GuardarPdfDoContrato,
  type PdfDoContratoGuardadoNaResposta,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDoPdfDosContratos } from '../_compartilhado/pdfDosContratos.ts';

function bytesDoBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
}

export function definirGuardarPdfDoContrato(
  servidor: ServidorDoPdfDosContratos,
): DefinicaoDaFuncao<GuardarPdfDoContrato, PdfDoContratoGuardadoNaResposta> {
  return {
    nome: 'guardar-pdf-do-contrato',
    entrada: esquemaDeGuardarPdfDoContrato,
    executar: async ({ id, contratoId, pdfBase64 }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const guardado = await servidor.guardarPdfDoContrato({ id, contratoId, pdf: bytesDoBase64(pdfBase64), autor });
      if (!guardado.ok) return falha(falhaDoCasoDeUso(guardado.erro));
      const { arquivo, repeticao } = guardado.valor;
      return sucesso({
        id: arquivo.id,
        contratoId: arquivo.contratoId,
        caminho: arquivo.caminho,
        bytes: arquivo.bytes,
        enviadoEm: arquivo.enviadoEm,
        repeticao,
      });
    },
  };
}
