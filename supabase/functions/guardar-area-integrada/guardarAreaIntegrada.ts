import {
  esquemaDeGuardarAreaIntegrada,
  type AreaIntegradaGravada,
  type GuardarAreaIntegrada,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDaPastagemExtra } from '../_compartilhado/pastagemExtra.ts';

export function definirGuardarAreaIntegrada(
  servidor: ServidorDaPastagemExtra,
): DefinicaoDaFuncao<GuardarAreaIntegrada, AreaIntegradaGravada> {
  return {
    nome: 'guardar-area-integrada',
    entrada: esquemaDeGuardarAreaIntegrada,
    executar: async ({ chave, ...comando }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const casos = servidor.casosDeUsoDoComando(chave);
      const gravada = await casos.guardarAreaIntegrada({ ...comando, chave, autorId: autor.id, usuario: autor });
      if (!gravada.ok) return falha(falhaDoCasoDeUso(gravada.erro));
      const { id, fazendaId, nome, origem, tipo, areaHa, kgMsPorHa, meses, gravadaEm } = gravada.valor;
      return sucesso({ id, fazendaId, nome, origem, tipo, areaHa, kgMsPorHa, meses: [...meses], gravadaEm });
    },
  };
}
