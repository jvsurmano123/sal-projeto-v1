import type {
  AnexoGuardadoNaResposta,
  DocumentoDeDespesasGerado,
  ExtratoDeDespesas,
  GeracaoDoDocumentoDeDespesas,
} from '@central/contratos';
import type { Resultado } from '@central/dominio';

export type FalhaDasDespesas = { readonly codigo: string };

export type EntradaDaDecisao = {
  readonly usuarioId: string;
  readonly chave: string;
  readonly despesaId: string;
  readonly decisao: 'aprovada' | 'recusada';
  readonly motivo: string | null;
};

export type EntradaDoEnvio = { readonly usuarioId: string; readonly chave: string; readonly competencia: string };

export type EntradaDoReembolso = { readonly usuarioId: string; readonly competencia: string };

export type PedidoDeAnexo = {
  readonly usuarioId: string;
  readonly anexoId: string;
  readonly donoTipo: 'despesa' | 'chamado';
  readonly donoId: string;
  readonly jpeg: Uint8Array;
};

export type EntradaDoExtrato = {
  readonly usuarioId: string;
  readonly clienteId: string;
  readonly competencia: string;
};

export type DespesasDoServidor = {
  readonly guardarAnexo: (pedido: PedidoDeAnexo) => Promise<Resultado<AnexoGuardadoNaResposta, FalhaDasDespesas>>;
  readonly enviarMes: (entrada: EntradaDoEnvio) => Promise<Resultado<{ readonly mes: string }, FalhaDasDespesas>>;
  readonly decidir: (entrada: EntradaDaDecisao) => Promise<Resultado<{ readonly id: string }, FalhaDasDespesas>>;
  readonly gerarReembolso: (
    entrada: EntradaDoReembolso,
  ) => Promise<Resultado<DocumentoDeDespesasGerado, FalhaDasDespesas>>;
  readonly gerarExtrato: (
    entrada: EntradaDoExtrato,
  ) => Promise<Resultado<GeracaoDoDocumentoDeDespesas, FalhaDasDespesas>>;
  readonly lerExtrato: (entrada: EntradaDoExtrato) => Promise<Resultado<ExtratoDeDespesas, FalhaDasDespesas>>;
};
