import { falha, sucesso } from '@central/dominio';
import type {
  ChamadosDoServidor,
  EntradaDaAbertura,
  EntradaDaCaptura,
  EntradaDaResposta,
} from '../chamadosDoServidor.ts';

export type ComportamentoDosChamados = Partial<ChamadosDoServidor>;

export function montarChamadosEmMemoria(comportamento: ComportamentoDosChamados = {}) {
  const chamadas: {
    readonly aberturas: EntradaDaAbertura[];
    readonly respostas: EntradaDaResposta[];
    readonly capturas: EntradaDaCaptura[];
  } = { aberturas: [], respostas: [], capturas: [] };
  const servidor: ChamadosDoServidor = {
    abrir: (entrada) => {
      chamadas.aberturas.push(entrada);
      return comportamento.abrir?.(entrada) ?? Promise.resolve(sucesso({ id: entrada.chamadoId }));
    },
    responder: (entrada) => {
      chamadas.respostas.push(entrada);
      return comportamento.responder?.(entrada) ?? Promise.resolve(falha({ codigo: 'nao_configurado' }));
    },
    lerCaptura: (entrada) => {
      chamadas.capturas.push(entrada);
      return comportamento.lerCaptura?.(entrada) ?? Promise.resolve(falha({ codigo: 'nao_configurado' }));
    },
  };
  return { servidor, chamadas };
}
