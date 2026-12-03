import { describe, expect, it } from 'vitest';
import { autorizar, type AcaoNaFazenda, type PerfilDaFazenda, type UsuarioParaAutorizar } from './autorizar.ts';

const FAZENDA = { id: 'fazenda-serra-dourada' };

function daFazenda(perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return {
    id: `pessoa-${perfil}`,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA.id, perfil, retiros: [] }],
    equipeMaxima: [],
  };
}

const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA.id }],
  equipeMaxima: [],
};

const CONSULTOR: UsuarioParaAutorizar = {
  id: 'consultor',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA.id }],
  equipeMaxima: ['consultor'],
};

type AcaoDoEstoque = Extract<
  AcaoNaFazenda,
  {
    readonly tipo:
      | 'lancar_entrada_e_baixa_de_insumo'
      | 'lancar_batida'
      | 'completar_preco_da_entrada'
      | 'ajustar_estoque';
  }
>['tipo'];

function pode(usuario: UsuarioParaAutorizar, tipo: AcaoDoEstoque): boolean {
  return autorizar(usuario, { tipo }, FAZENDA).ok;
}

const PERFIS = ['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'] as const;

describe('D-058 · entrada, baixa de insumo e batida: admin, gerente e suplementador', () => {
  it.each(['lancar_entrada_e_baixa_de_insumo', 'lancar_batida'] as const)(
    '%s pelos perfis da fazenda',
    (tipo) => {
      expect(PERFIS.filter((perfil) => pode(daFazenda(perfil), tipo))).toEqual(['admin', 'gerente', 'suplementador']);
    },
  );

  it('o dono do cliente lança como o admin e o consultor não lança estoque', () => {
    expect(pode(DONO, 'lancar_entrada_e_baixa_de_insumo')).toBe(true);
    expect(pode(CONSULTOR, 'lancar_entrada_e_baixa_de_insumo')).toBe(false);
  });

  it('o vaqueiro é recusado com acao_fora_do_perfil', () => {
    expect(autorizar(daFazenda('vaqueiro'), { tipo: 'lancar_batida' }, FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'lancar_batida', fazendaId: FAZENDA.id },
    });
  });
});

describe('D-054 · D-870 · completar o preço da entrada é de quem vê R$ na fazenda', () => {
  it('admin e gerente completam; o suplementador, que lançou sem preço, não', () => {
    expect(PERFIS.filter((perfil) => pode(daFazenda(perfil), 'completar_preco_da_entrada'))).toEqual([
      'admin',
      'gerente',
    ]);
    expect(pode(DONO, 'completar_preco_da_entrada')).toBe(true);
  });
});

describe('D-055 · ajuste de estoque pela contagem', () => {
  it('admin e dono ajustam direto, o gerente ajusta com aprovação e os demais não ajustam', () => {
    expect(PERFIS.filter((perfil) => pode(daFazenda(perfil), 'ajustar_estoque'))).toEqual(['admin', 'gerente']);
    expect(autorizar(daFazenda('gerente'), { tipo: 'ajustar_estoque' }, FAZENDA)).toMatchObject({
      ok: true,
      valor: { decisao: 'pode_com_aprovacao' },
    });
    expect(autorizar(DONO, { tipo: 'ajustar_estoque' }, FAZENDA)).toMatchObject({
      ok: true,
      valor: { decisao: 'pode' },
    });
    expect(pode(CONSULTOR, 'ajustar_estoque')).toBe(false);
  });
});
