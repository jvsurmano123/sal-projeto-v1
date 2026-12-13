import { describe, expect, it } from 'vitest';
import { fazendasDosVinculos } from './leitorDasFazendasDaPessoaSupabase.ts';

function vinculo(id: string, papel = 'usuario_fazenda', situacao: 'ativa' | 'inativa' = 'ativa') {
  const fazenda = { id, nome: `Fazenda ${id}`, ativa: situacao === 'ativa', cliente: { nome: 'Cliente' } };
  return { papel_vinculo: papel, fazenda };
}

describe('D-058 · fazendas da pessoa', () => {
  it('o dono entra como dono_cliente e o usuário entra com o perfil que tem naquela fazenda', () => {
    const lidas = fazendasDosVinculos(
      [vinculo('a', 'dono_cliente'), vinculo('b')],
      [{ fazenda_id: 'b', perfil: 'gerente', excecoes: [] }],
    );
    expect(lidas.map(({ fazendaId, papel }) => [fazendaId, papel])).toEqual([
      ['a', 'dono_cliente'],
      ['b', 'gerente'],
    ]);
  });

  it('fazenda inativa e acesso sem perfil ativo não aparecem', () => {
    expect(fazendasDosVinculos([vinculo('a', 'dono_cliente', 'inativa'), vinculo('b')], [])).toEqual([]);
  });

  it('perfil desconhecido não abre a fazenda', () => {
    expect(fazendasDosVinculos([vinculo('a')], [{ fazenda_id: 'a', perfil: 'novo_perfil', excecoes: [] }])).toEqual([]);
  });
});

describe('D-716 · exceções da pessoa na sessão', () => {
  it('a exceção de aprovar chega traduzida para o autorizar', () => {
    const [lida] = fazendasDosVinculos(
      [vinculo('a')],
      [{ fazenda_id: 'a', perfil: 'gerente', excecoes: [{ permissao: 'aprovar', estado: 'desliga' }] }],
    );
    expect(lida?.excecoes).toEqual({ aprovar: 'desliga' });
    expect(lida?.permissoes).not.toContain('aprovar');
  });
});
