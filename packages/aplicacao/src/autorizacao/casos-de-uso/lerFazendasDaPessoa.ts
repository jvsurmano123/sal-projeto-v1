import {
  falha,
  sucesso,
  type ExcecoesDoUsuario,
  type PapelDaPessoaNaFazenda,
  type PermissaoDaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Autenticador, FalhaDeConexao } from '../portas.ts';

export type FazendaDaPessoa = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly clienteNome: string;
  readonly papel: PapelDaPessoaNaFazenda;
  readonly permissoes: ReadonlyArray<PermissaoDaFazenda>;
  readonly excecoes?: ExcecoesDoUsuario;
};

export function autorNaFazendaDaPessoa(usuarioId: string, fazenda: FazendaDaPessoa): UsuarioParaAutorizar {
  const { fazendaId, papel, excecoes } = fazenda;
  const vinculo =
    papel === 'dono_cliente'
      ? { papel, fazendaId }
      : { papel: 'usuario_fazenda' as const, fazendaId, perfil: papel, retiros: [], ...(excecoes ? { excecoes } : {}) };
  return { id: usuarioId, equipeMaxima: [], vinculos: [vinculo] };
}

export type LeitorDasFazendasDaPessoa = {
  readonly lerFazendasDaPessoa: (
    usuarioId: string,
  ) => Promise<Resultado<ReadonlyArray<FazendaDaPessoa>, FalhaDeConexao>>;
};

export type ErroDeLerFazendasDaPessoa = FalhaDeConexao | { readonly codigo: 'sem_sessao' };

export type DependenciasDeLerFazendasDaPessoa = {
  readonly autenticador: Autenticador;
  readonly fazendasDaPessoa: LeitorDasFazendasDaPessoa;
};

export function criarLerFazendasDaPessoa({ autenticador, fazendasDaPessoa }: DependenciasDeLerFazendasDaPessoa) {
  return async function lerFazendasDaPessoa(): Promise<
    Resultado<ReadonlyArray<FazendaDaPessoa>, ErroDeLerFazendasDaPessoa>
  > {
    const estado = await autenticador.lerSessao();
    if (estado.tipo !== 'ativa') return falha({ codigo: 'sem_sessao' });
    const lidas = await fazendasDaPessoa.lerFazendasDaPessoa(estado.sessao.usuarioId);
    if (!lidas.ok) return lidas;
    const porFazenda = new Map<string, FazendaDaPessoa>();
    for (const fazenda of lidas.valor) {
      if (porFazenda.get(fazenda.fazendaId)?.papel !== 'dono_cliente') porFazenda.set(fazenda.fazendaId, fazenda);
    }
    return sucesso([...porFazenda.values()].sort((uma, outra) => uma.nome.localeCompare(outra.nome, 'pt-BR')));
  };
}
