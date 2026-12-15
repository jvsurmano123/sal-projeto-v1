import { describe, expect, it } from 'vitest';
import { fazendasDosVinculos } from './leitorDasFazendasDaPessoaSupabase.ts';

function vinculo(id: string, papel = 'usuario_fazenda', situacao: 'ativa' | 'inativa' = 'ativa') {
  const fazenda = {
    id,
    nome: `Fazenda ${id}`,
    ativa: situacao === 'ativa',
    cliente_id: 'c1',
    cliente: { nome: 'Cliente' },
  };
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

describe('B4.1 · o desliga da pessoa vence o vínculo de dono na casca', () => {
  it('o admin dono com ver_pbc desligado perde a área do PBC e mantém o resto', () => {
    const [lida] = fazendasDosVinculos(
      [vinculo('a', 'dono_cliente')],
      [{ fazenda_id: 'a', perfil: 'admin', excecoes: [{ permissao: 'ver_pbc', estado: 'desliga' }] }],
    );
    expect(lida?.papel).toBe('dono_cliente');
    expect(lida?.permissoes).not.toContain('ver_pbc');
    expect(lida?.permissoes).toContain('ver_valores');
  });

  it('o dono sem exceção segue com todas as permissões da fazenda', () => {
    const [lida] = fazendasDosVinculos([vinculo('a', 'dono_cliente')], []);
    expect(lida?.permissoes).toContain('ver_pbc');
  });
});

describe('D-1042 · o sócio de verdade não perde o que desligaram na linha dele', () => {
  const TUDO_DESLIGADO = [
    { permissao: 'ver_valores', estado: 'desliga' },
    { permissao: 'ver_pbc', estado: 'desliga' },
    { permissao: 'aprovar', estado: 'desliga' },
  ];

  it('a admin sócia do cliente segue com R$, PBC e aprovar; o admin não sócio perde os três', () => {
    const [socia] = fazendasDosVinculos(
      [vinculo('a', 'dono_cliente')],
      [{ fazenda_id: 'a', perfil: 'admin', excecoes: TUDO_DESLIGADO }],
      ['c1'],
    );
    const [naoSocio] = fazendasDosVinculos(
      [vinculo('a', 'dono_cliente')],
      [{ fazenda_id: 'a', perfil: 'admin', excecoes: TUDO_DESLIGADO }],
      [],
    );
    expect(socia?.permissoes).toEqual(expect.arrayContaining(['ver_valores', 'ver_pbc', 'aprovar']));
    expect(socia?.excecoes).toEqual({});
    expect(naoSocio?.permissoes).not.toContain('ver_valores');
    expect(naoSocio?.permissoes).not.toContain('aprovar');
  });

  it('o sócio de outro cliente não ganha nada nesta fazenda', () => {
    const [lida] = fazendasDosVinculos(
      [vinculo('a')],
      [{ fazenda_id: 'a', perfil: 'gerente', excecoes: TUDO_DESLIGADO }],
      ['outro-cliente'],
    );
    expect(lida?.permissoes).not.toContain('ver_pbc');
  });
});
