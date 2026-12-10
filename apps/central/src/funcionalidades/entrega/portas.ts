import type { Resultado } from '@central/dominio';

export type FalhaDoLink = {
  readonly codigo: 'sem_permissao' | 'sem_conexao' | 'falha_no_servidor' | 'indisponivel' | 'exemplo';
};

export type LinkGerado = { readonly linkId: string; readonly endereco: string; readonly venceEm: string };

export type LinkRenovado = { readonly linkId: string; readonly venceEm: string };

export type LinksDaEntrega = {
  readonly gerar: (entregaId: string) => Promise<Resultado<LinkGerado, FalhaDoLink>>;
  readonly renovar: (linkId: string) => Promise<Resultado<LinkRenovado, FalhaDoLink>>;
  readonly revogar: (linkId: string) => Promise<Resultado<'revogado', FalhaDoLink>>;
};

export type FalhaDoRelatorio = {
  readonly codigo:
    | 'visita_sem_checkout'
    | 'visita_inexistente'
    | 'sem_permissao'
    | 'sem_conexao'
    | 'falha_no_servidor'
    | 'indisponivel';
};

export type RelatorioEntregue = { readonly versao: number; readonly entregueEm: string };

export type PedidoDoRelatorio = {
  readonly fazendaId: string;
  readonly visitaId: string;
  readonly comentario: string | null;
  readonly entregaId: string;
};

export type EntregaDoRelatorioDaVisita = {
  readonly ler: (visitaId: string) => Promise<Resultado<RelatorioEntregue | null, FalhaDoRelatorio>>;
  readonly entregar: (pedido: PedidoDoRelatorio) => Promise<Resultado<RelatorioEntregue, FalhaDoRelatorio>>;
};
