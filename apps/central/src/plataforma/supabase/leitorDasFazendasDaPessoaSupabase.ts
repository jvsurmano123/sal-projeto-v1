import type { FazendaDaPessoa, LeitorDasFazendasDaPessoa } from '@central/aplicacao';
import { excecoesDaLinha } from '@central/contratos';
import {
  excecoesParaAutorizar,
  falha,
  permissoesDoDono,
  permissoesEfetivas,
  sucesso,
  type PerfilDaFazenda,
} from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const PERFIS_DA_FAZENDA: ReadonlyArray<PerfilDaFazenda> = [
  'admin',
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
];

type LinhaDoVinculo = {
  readonly papel_vinculo: string;
  readonly fazenda: {
    readonly id: string;
    readonly nome: string;
    readonly ativa: boolean;
    readonly cliente: { readonly nome: string };
  };
};

type PerfilNaFazenda = {
  readonly fazenda_id: string;
  readonly perfil: string;
  readonly excecoes: unknown;
};

export function fazendasDosVinculos(
  vinculos: ReadonlyArray<LinhaDoVinculo>,
  perfis: ReadonlyArray<PerfilNaFazenda>,
): ReadonlyArray<FazendaDaPessoa> {
  const perfilDe = new Map(perfis.map((linha) => [linha.fazenda_id, linha]));
  return vinculos
    .filter(({ fazenda }) => fazenda.ativa)
    .flatMap(({ papel_vinculo: vinculo, fazenda }): ReadonlyArray<FazendaDaPessoa> => {
      const base = { fazendaId: fazenda.id, nome: fazenda.nome, clienteNome: fazenda.cliente.nome };
      const linha = perfilDe.get(fazenda.id);
      const perfil = PERFIS_DA_FAZENDA.find((conhecido) => conhecido === linha?.perfil);
      const excecoes = excecoesDaLinha(linha?.excecoes);
      const doPerfil = perfil === undefined ? {} : { perfil, excecoes: excecoesParaAutorizar(excecoes) };
      if (vinculo === 'dono_cliente') {
        return [{ ...base, papel: 'dono_cliente', permissoes: permissoesDoDono(excecoes), ...doPerfil }];
      }
      if (perfil === undefined) return [];
      return [{ ...base, papel: perfil, permissoes: permissoesEfetivas(perfil, excecoes), ...doPerfil }];
    });
}

export function criarLeitorDasFazendasDaPessoaSupabase(cliente: ClienteSupabase): LeitorDasFazendasDaPessoa {
  return {
    lerFazendasDaPessoa: async (usuarioId) => {
      const [vinculos, perfis] = await Promise.all([
        cliente
          .from('vinculo_fazenda')
          .select('papel_vinculo, fazenda(id, nome, ativa, cliente(nome))')
          .eq('usuario_id', usuarioId)
          .in('papel_vinculo', ['usuario_fazenda', 'dono_cliente']),
        cliente
          .from('usuario_fazenda')
          .select('fazenda_id, perfil, excecoes')
          .eq('usuario_id', usuarioId)
          .eq('ativo', true),
      ]);
      if (vinculos.error !== null) return falha(falhaDaConsulta(vinculos.status));
      if (perfis.error !== null) return falha(falhaDaConsulta(perfis.status));
      return sucesso(fazendasDosVinculos(vinculos.data, perfis.data));
    },
  };
}
