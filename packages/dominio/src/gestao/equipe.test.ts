import { describe, expect, it } from 'vitest';
import {
  decidirEquipe,
  excecoesQueValem,
  permissoesDoDono,
  permissoesEfetivas,
  type PessoaDaFazenda,
} from './equipe.ts';
import { FAZENDA, daFazenda, por, codigo } from './gestaoDeTeste.ts';

const PESSOA: PessoaDaFazenda = {
  id: 'uf1',
  fazendaId: FAZENDA,
  usuarioId: 'vaqueiro',
  versao: 1,
  perfil: 'vaqueiro',
  retiros: [],
  excecoes: [],
  ativo: true,
};

describe('D-053 · D-716 · equipe da fazenda: perfil e exceções', () => {
  const ajustar = { tipo: 'ajustar', perfil: 'leitura', retiros: [], excecoes: [] } as const;

  it('só o dono muda a equipe e ninguém muda o próprio acesso', () => {
    expect(codigo(decidirEquipe(PESSOA, ajustar, por(daFazenda('gerente'))))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirEquipe({ ...PESSOA, usuarioId: 'admin' }, ajustar, por(daFazenda('admin'))))).toBe(
      'nao_muda_o_proprio_acesso',
    );
    expect(codigo(decidirEquipe(null, ajustar, por(daFazenda('admin'))))).toBe('registro_nao_encontrado');
  });

  it('D-057 · capataz precisa de retiro', () => {
    const semRetiro = { ...ajustar, perfil: 'capataz' } as const;
    expect(codigo(decidirEquipe(PESSOA, semRetiro, por(daFazenda('admin'))))).toBe('capataz_sem_retiro');
    expect(codigo(decidirEquipe(PESSOA, { ...semRetiro, retiros: ['r1'] }, por(daFazenda('admin'))))).toBe('ok');
  });

  it('D-1003 · B4 · o admin (dono) não fica preso a retiro', () => {
    const admin = { ...ajustar, perfil: 'admin' } as const;
    expect(codigo(decidirEquipe(PESSOA, { ...admin, retiros: ['r1'] }, por(daFazenda('admin'))))).toBe(
      'admin_sem_retiro',
    );
    expect(codigo(decidirEquipe(PESSOA, admin, por(daFazenda('admin'))))).toBe('ok');
  });

  it('B4 · a fazenda nunca fica sem admin ativo: rebaixar ou desativar o último é recusado', () => {
    const ultimo = { ...PESSOA, perfil: 'admin', retiros: [], outrosAdminsAtivos: 0 } as const;
    const dono = por(daFazenda('admin'));
    expect(codigo(decidirEquipe(ultimo, ajustar, dono))).toBe('ultimo_admin_da_fazenda');
    expect(codigo(decidirEquipe(ultimo, { tipo: 'desativar' }, dono))).toBe('ultimo_admin_da_fazenda');
    expect(codigo(decidirEquipe({ ...ultimo, outrosAdminsAtivos: 1 }, ajustar, dono))).toBe('ok');
    expect(codigo(decidirEquipe(ultimo, { ...ajustar, perfil: 'admin' }, dono))).toBe('ok');
  });

  it('guarda só a exceção que muda o padrão do perfil', () => {
    const decidida = decidirEquipe(
      PESSOA,
      {
        ...ajustar,
        excecoes: [
          { permissao: 'ver_pbc', estado: 'liga' },
          { permissao: 'ver_valores', estado: 'liga' },
          { permissao: 'aprovar', estado: 'desliga' },
        ],
      },
      por(daFazenda('admin')),
    );
    expect(decidida).toMatchObject({ valor: { excecoes: [{ permissao: 'ver_valores', estado: 'liga' }], versao: 2 } });
    expect(permissoesEfetivas('leitura', [{ permissao: 'ver_valores', estado: 'liga' }])).toEqual([
      'ver_pbc',
      'ver_valores',
    ]);
    expect(permissoesEfetivas('leitura', [{ permissao: 'ver_pbc', estado: 'desliga' }])).toEqual([]);
  });

  it('D-1042 · o sócio não perde ver valores, ver PBC nem aprovar; os lançamentos desligados continuam valendo', () => {
    const desligadas = [
      { permissao: 'ver_valores', estado: 'desliga' },
      { permissao: 'ver_pbc', estado: 'desliga' },
      { permissao: 'aprovar', estado: 'desliga' },
      { permissao: 'lancar_cocho', estado: 'desliga' },
      { permissao: 'lancar_batida', estado: 'liga' },
    ] as const;
    expect(excecoesQueValem(desligadas, 'socio')).toEqual([
      { permissao: 'lancar_cocho', estado: 'desliga' },
      { permissao: 'lancar_batida', estado: 'liga' },
    ]);
    expect(excecoesQueValem(desligadas, 'nao_socio')).toEqual(desligadas);
    expect(permissoesDoDono(excecoesQueValem(desligadas, 'socio'))).toEqual(
      expect.arrayContaining(['ver_valores', 'ver_pbc', 'aprovar']),
    );
    expect(permissoesEfetivas('gerente', excecoesQueValem(desligadas, 'socio'))).not.toContain('lancar_cocho');
  });

  it('o dono perde só o que a própria pessoa desligou, e o liga não tira nada (B4.1, D-716)', () => {
    const semPbc = permissoesDoDono([{ permissao: 'ver_pbc', estado: 'desliga' }]);
    expect(semPbc).not.toContain('ver_pbc');
    expect(semPbc).toContain('ver_valores');
    expect(permissoesDoDono([{ permissao: 'ver_pbc', estado: 'liga' }])).toContain('ver_pbc');
  });

  it('desativar e reativar', () => {
    const dono = por(daFazenda('admin'));
    expect(decidirEquipe(PESSOA, { tipo: 'desativar' }, dono)).toMatchObject({ valor: { ativo: false } });
    expect(decidirEquipe({ ...PESSOA, ativo: false }, { tipo: 'reativar' }, dono)).toMatchObject({
      valor: { ativo: true },
    });
  });
});
