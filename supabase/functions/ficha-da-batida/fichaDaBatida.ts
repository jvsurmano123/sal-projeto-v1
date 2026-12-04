import type { FichaDaBatida, FichaDaBatidaNaResposta } from '@central/contratos';
import { esquemaDeFichaDaBatida } from '@central/contratos';
import { autorizar, falha, sucesso } from '@central/dominio';
import { paraBase64 } from '../_compartilhado/bytes.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { ServidorDasFichas } from '../_compartilhado/fichasDoCampo.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirFichaDaBatida(
  servidor: ServidorDasFichas,
): DefinicaoDaFuncao<FichaDaBatida, FichaDaBatidaNaResposta> {
  return {
    nome: 'ficha-da-batida',
    entrada: esquemaDeFichaDaBatida,
    executar: async (entrada, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const autorizado = autorizar(autor, { tipo: 'ver_a_fazenda' }, { id: entrada.fazendaId });
      if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
      const pdf = await servidor.gerarFicha(entrada);
      return sucesso({ nome: `ficha-da-batida-${entrada.dia}.pdf`, pdfEmBase64: paraBase64(pdf) });
    },
  };
}
