import { esquemaDeGuardarGeometriaDoPasto, type GuardarGeometriaDoPasto } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDaGeometria } from '../_compartilhado/adaptadores/geometriaDoPastoDoServidor.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

export type RespostaDaGeometria = { readonly pastoId: string };

export function definirGuardarGeometriaDoPasto(
  servidor: ServidorDaGeometria,
): DefinicaoDaFuncao<GuardarGeometriaDoPasto, RespostaDaGeometria> {
  return {
    nome: 'guardar-geometria-pasto',
    entrada: esquemaDeGuardarGeometriaDoPasto,
    executar: async (entrada, { usuario }) => {
      const gravado = await servidor.guardar({ ...entrada, autorId: usuario.id });
      if (!gravado.ok) {
        return falha(
          falhaNaFuncao(gravado.erro.codigo === 'sem_permissao' ? 'sem_permissao' : 'defeito', {
            codigo: gravado.erro.codigo,
          }),
        );
      }
      return sucesso({ pastoId: entrada.pastoId });
    },
  };
}
