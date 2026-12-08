import { describe, expect, it } from 'vitest';
import { vinculosDasLinhas } from './perfilDoCampoSupabase.ts';

describe('D-716 · o perfil lido no aparelho leva as exceções do vínculo', () => {
  it('traduz a exceção gravada pela equipe para a ação que o autorizar confere', () => {
    const vinculos = vinculosDasLinhas(
      [{ fazenda_id: 'fazenda-1', papel_vinculo: 'usuario_fazenda' }],
      [
        {
          fazenda_id: 'fazenda-1',
          perfil: 'vaqueiro',
          retiros: ['retiro-1'],
          excecoes: [{ permissao: 'lancar_rebanho', estado: 'desliga' }],
        },
      ],
    );

    expect(vinculos).toEqual([
      {
        papel: 'usuario_fazenda',
        fazendaId: 'fazenda-1',
        perfil: 'vaqueiro',
        retiros: ['retiro-1'],
        excecoes: { lancar_rebanho: 'desliga' },
      },
    ]);
  });

  it('exceção desconhecida não muda o perfil', () => {
    const vinculos = vinculosDasLinhas(
      [{ fazenda_id: 'fazenda-1', papel_vinculo: 'usuario_fazenda' }],
      [
        {
          fazenda_id: 'fazenda-1',
          perfil: 'vaqueiro',
          retiros: ['retiro-1'],
          excecoes: [{ permissao: 'permissao_que_nao_existe', estado: 'liga' }],
        },
      ],
    );

    expect(vinculos).toEqual([
      { papel: 'usuario_fazenda', fazendaId: 'fazenda-1', perfil: 'vaqueiro', retiros: ['retiro-1'], excecoes: {} },
    ]);
  });

  it('D-987 · usuario_fazenda sem a linha de vinculo_fazenda não abre a fazenda', () => {
    const vinculos = vinculosDasLinhas([], [{ fazenda_id: 'fazenda-1', perfil: 'admin', retiros: [], excecoes: [] }]);

    expect(vinculos).toEqual([]);
  });
});
