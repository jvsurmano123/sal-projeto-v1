import type { AnexoGuardadoNaResposta } from '@central/contratos';
import { falha } from '@central/dominio';
import type { PedidoDeAnexo } from '../adaptadores/anexosDoServidor.ts';
import type { EntradaDoExtrato } from '../adaptadores/extratoDoClienteSupabase.ts';
import type {
  DespesasDoServidor,
  EntradaDaDecisao,
  EntradaDoEnvio,
  EntradaDoReembolso,
} from '../despesasDoServidor.ts';

export type ComportamentoDasDespesas = Partial<DespesasDoServidor>;

export type ChamadasDasDespesas = {
  readonly anexos: PedidoDeAnexo[];
  readonly envios: EntradaDoEnvio[];
  readonly decisoes: EntradaDaDecisao[];
  readonly reembolsos: EntradaDoReembolso[];
  readonly extratos: EntradaDoExtrato[];
  readonly leituras: EntradaDoExtrato[];
};

const semComportamento = () => Promise.resolve(falha({ codigo: 'nao_configurado' }));

function chamar<T, R>(chamadas: T[], entrada: T, responder?: (entrada: T) => R) {
  chamadas.push(entrada);
  return responder === undefined ? semComportamento() : responder(entrada);
}

function criarServidor(comportamento: ComportamentoDasDespesas, chamadas: ChamadasDasDespesas): DespesasDoServidor {
  return {
    guardarAnexo: (pedido) => chamar(chamadas.anexos, pedido, comportamento.guardarAnexo),
    enviarMes: (entrada) => chamar(chamadas.envios, entrada, comportamento.enviarMes),
    decidir: (entrada) => chamar(chamadas.decisoes, entrada, comportamento.decidir),
    gerarReembolso: (entrada) => chamar(chamadas.reembolsos, entrada, comportamento.gerarReembolso),
    gerarExtrato: (entrada) => chamar(chamadas.extratos, entrada, comportamento.gerarExtrato),
    lerExtrato: (entrada) => chamar(chamadas.leituras, entrada, comportamento.lerExtrato),
  };
}

export function montarDespesasEmMemoria(comportamento: ComportamentoDasDespesas = {}) {
  const chamadas: ChamadasDasDespesas = {
    anexos: [],
    envios: [],
    decisoes: [],
    reembolsos: [],
    extratos: [],
    leituras: [],
  };
  return { servidor: criarServidor(comportamento, chamadas), chamadas };
}

export const ANEXO_GUARDADO: AnexoGuardadoNaResposta = {
  caminho: 'despesa/0190f3a2-7c4e-7a10-9b1d-0000000000d1/0190f3a2-7c4e-7a10-9b1d-0000000000a1.jpg',
  repeticao: 'primeira_vez',
};
