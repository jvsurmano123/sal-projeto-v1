import {
  esquemaDeRegistrarAparelho,
  type AparelhoRegistrado,
  type RegistrarAparelho,
} from '@central/contratos';
import { sucesso } from '@central/dominio';
import type { ServidorDosLancamentos } from '../_compartilhado/lancamentosDoCampo.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirRegistrarAparelho(
  servidor: ServidorDosLancamentos,
): DefinicaoDaFuncao<RegistrarAparelho, AparelhoRegistrado> {
  return {
    nome: 'registrar-aparelho',
    entrada: esquemaDeRegistrarAparelho,
    executar: async ({ aparelhoId }, { usuario, log }) => {
      const registrado = await servidor.registrarAparelho({ aparelhoId, usuarioId: usuario.id });
      if (!registrado.ok) {
        log.relatarErro('aparelho da pessoa não registrado', { erroTipo: registrado.erro.codigo });
        return sucesso({ registros: 0 });
      }
      return sucesso({ registros: registrado.valor });
    },
  };
}
