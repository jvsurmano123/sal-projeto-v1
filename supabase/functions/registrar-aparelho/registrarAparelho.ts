import { esquemaDeRegistrarAparelho, type AparelhoRegistrado, type RegistrarAparelho } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDosLancamentos } from '../_compartilhado/lancamentosDoCampo.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';
import { hashDoSegredo } from '../_compartilhado/segredoDoAparelho.ts';

export function definirRegistrarAparelho(
  servidor: ServidorDosLancamentos,
): DefinicaoDaFuncao<RegistrarAparelho, AparelhoRegistrado> {
  return {
    nome: 'registrar-aparelho',
    entrada: esquemaDeRegistrarAparelho,
    executar: async ({ aparelhoId, segredoDoAparelho }, { usuario, log }) => {
      const segredoHash = segredoDoAparelho === undefined ? '' : await hashDoSegredo(segredoDoAparelho);
      const registrado = await servidor.registrarAparelho({ aparelhoId, usuarioId: usuario.id, segredoHash });
      if (!registrado.ok) {
        log.relatarErro('aparelho da pessoa não registrado', { erroTipo: registrado.erro.codigo });
        return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
      }
      return sucesso({ registros: registrado.valor });
    },
  };
}
