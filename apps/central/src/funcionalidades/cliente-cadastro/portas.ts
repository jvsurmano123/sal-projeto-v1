import type { Resultado } from '@central/dominio';

export type SocioDoCadastro = {
  readonly socioId: string;
  readonly nome: string;
  readonly usuarioId: string | null;
  readonly pessoa: string | null;
};

export type PessoaQuePodeSerSocia = { readonly usuarioId: string; readonly nome: string };

export type SociosDoCliente = {
  readonly socios: ReadonlyArray<SocioDoCadastro>;
  readonly pessoas: ReadonlyArray<PessoaQuePodeSerSocia>;
};

export type FalhaDosSocios = {
  readonly codigo:
    | 'sem_permissao'
    | 'pessoa_fora_do_cliente'
    | 'pessoa_ja_ligada'
    | 'sem_conexao'
    | 'falha_no_servidor'
    | 'indisponivel';
};

export type PedidoDeLigarSocio = { readonly socioId: string; readonly usuarioId: string | null };

export type LigacaoDosSocios = {
  readonly ler: (fazendaId: string) => Promise<Resultado<SociosDoCliente, FalhaDosSocios>>;
  readonly ligar: (pedido: PedidoDeLigarSocio) => Promise<Resultado<null, FalhaDosSocios>>;
};
