import type { FazendaDaLotacao } from '@central/aplicacao';
import type { Fuso, Resultado } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import type { FalhaNaFuncao } from './resposta.ts';

export type TipoDoDocumentoDoCliente = 'plano_tatico' | 'metas' | 'tabela_precos' | 'projecao_rebanho';

export type AcaoNoDocumentoDoCliente = 'rascunho' | 'publicar';

export type PedidoDeGravacaoDoCliente = {
  readonly fazendaId: string;
  readonly tipo: TipoDoDocumentoDoCliente;
  readonly ano: number | null;
  readonly acao: AcaoNoDocumentoDoCliente;
  readonly revisao?: number | undefined;
  readonly entrada: Record<string, unknown>;
};

export type ContextoDaGravacaoDoCliente = {
  readonly autorId: string;
  readonly fuso: Fuso;
};

export type GravacaoDoDocumentoDoCliente = {
  readonly versao: number;
  readonly publicada: boolean;
};

export type ServidorDoDocumentoDoCliente = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly lerFazenda: (fazendaId: string) => Promise<FazendaDaLotacao | undefined>;
  readonly gravar: (
    pedido: PedidoDeGravacaoDoCliente,
    contexto: ContextoDaGravacaoDoCliente,
  ) => Promise<Resultado<GravacaoDoDocumentoDoCliente, FalhaNaFuncao>>;
};
