import { falha, sucesso, type PastoDoPlanoDeTratos } from '@central/dominio';
import type { CategoriasVigentes, LeitorDoCadastroDoCalendarioSanitario } from '../sanitario/portas.ts';
import type { LeitorDoCadastroDoPlanoDeTratos } from '../tratos/portas.ts';

export type CadastroDoCalendarioEmMemoria = {
  readonly categorias: CategoriasVigentes;
  readonly produtosSanitarios: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly semConexao?: true;
};

export type CadastroDoPlanoDeTratosEmMemoria = {
  readonly insumos: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly pastos: Readonly<Record<string, ReadonlyArray<PastoDoPlanoDeTratos>>>;
  readonly semConexao?: true;
};

const SEM_CONEXAO = falha({ codigo: 'sem_conexao' } as const);

export function criarLeitorDoCadastroDoCalendarioEmMemoria(
  estado: CadastroDoCalendarioEmMemoria,
): LeitorDoCadastroDoCalendarioSanitario {
  return {
    lerCategoriasVigentes: () => Promise.resolve(estado.semConexao ? SEM_CONEXAO : sucesso(estado.categorias)),
    lerProdutosSanitarios: (fazendaId) => Promise.resolve(sucesso(estado.produtosSanitarios[fazendaId] ?? [])),
  };
}

export function criarLeitorDoCadastroDoPlanoDeTratosEmMemoria(
  estado: CadastroDoPlanoDeTratosEmMemoria,
): LeitorDoCadastroDoPlanoDeTratos {
  return {
    lerInsumosAtivos: (fazendaId) =>
      Promise.resolve(estado.semConexao ? SEM_CONEXAO : sucesso(estado.insumos[fazendaId] ?? [])),
    lerPastosAtivos: (fazendaId) => Promise.resolve(sucesso(estado.pastos[fazendaId] ?? [])),
  };
}
