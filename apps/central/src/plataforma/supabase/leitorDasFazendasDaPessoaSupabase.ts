import type { FazendaDaPessoa, LeitorDasFazendasDaPessoa } from '@central/aplicacao';
import { falha, sucesso, type PapelDaPessoaNaFazenda } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const PAPEIS: ReadonlyArray<PapelDaPessoaNaFazenda> = [
  'dono_cliente',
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

type PerfilNaFazenda = { readonly fazenda_id: string; readonly perfil: string };

export function fazendasDosVinculos(
  vinculos: ReadonlyArray<LinhaDoVinculo>,
  perfis: ReadonlyArray<PerfilNaFazenda>,
): ReadonlyArray<FazendaDaPessoa> {
  const perfilDe = new Map(perfis.map((linha) => [linha.fazenda_id, linha.perfil]));
  return vinculos
    .filter(({ fazenda }) => fazenda.ativa)
    .flatMap(({ papel_vinculo: vinculo, fazenda }) => {
      const codigo = vinculo === 'dono_cliente' ? vinculo : perfilDe.get(fazenda.id);
      const papel = PAPEIS.find((conhecido) => conhecido === codigo);
      return papel === undefined
        ? []
        : [{ fazendaId: fazenda.id, nome: fazenda.nome, clienteNome: fazenda.cliente.nome, papel }];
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
        cliente.from('usuario_fazenda').select('fazenda_id, perfil').eq('usuario_id', usuarioId).eq('ativo', true),
      ]);
      if (vinculos.error !== null) return falha(falhaDaConsulta(vinculos.status));
      if (perfis.error !== null) return falha(falhaDaConsulta(perfis.status));
      return sucesso(fazendasDosVinculos(vinculos.data, perfis.data));
    },
  };
}
