import { falha, sucesso } from '@central/dominio';
import type { ChamadosDoServidor, EntradaDaAbertura, EntradaDaResposta } from '../chamadosDoServidor.ts';

export type ComportamentoDosChamados = Partial<ChamadosDoServidor>;

export function montarChamadosEmMemoria(comportamento: ComportamentoDosChamados = {}) {
  const chamadas: { readonly aberturas: EntradaDaAbertura[]; readonly respostas: EntradaDaResposta[] } = {
    aberturas: [],
    respostas: [],
  };
  const servidor: ChamadosDoServidor = {
    abrir: (entrada) => {
      chamadas.aberturas.push(entrada);
      return comportamento.abrir?.(entrada) ?? Promise.resolve(sucesso({ id: entrada.chamadoId }));
    },
    responder: (entrada) => {
      chamadas.respostas.push(entrada);
      return comportamento.responder?.(entrada) ?? Promise.resolve(falha({ codigo: 'nao_configurado' }));
    },
  };
  return { servidor, chamadas };
}
