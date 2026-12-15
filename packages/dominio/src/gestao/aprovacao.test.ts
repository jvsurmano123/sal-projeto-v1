import { describe, expect, it } from 'vitest';
import { decidirPedido, podeDecidirPedido, type PedidoDeAprovacao } from './aprovacao.ts';
import {
  FAZENDA,
  AGORA,
  daFazenda,
  daMaxima,
  daFazendaComExcecoes,
  donoDaFazenda,
  por,
  codigo,
} from './gestaoDeTeste.ts';

const PEDIDO: PedidoDeAprovacao = {
  id: 'p1',
  fazendaId: FAZENDA,
  versao: 1,
  tipo: 'transferencia',
  titulo: '86 cabeças',
  detalhe: '',
  solicitanteId: 'capataz',
  solicitadoEm: AGORA,
  situacao: 'pendente',
  motivo: null,
  decididoPor: null,
  decididoEm: null,
};

describe('D-055 · D-058 · pedidos de aprovação', () => {
  it.each([
    ['transferencia', daFazenda('vaqueiro'), 'ok'],
    ['compra_venda', daFazenda('vaqueiro'), 'acao_fora_do_perfil'],
    ['abate', daFazenda('capataz'), 'ok'],
    ['ajuste_estoque', daFazenda('capataz'), 'acao_fora_do_perfil'],
    ['ajuste_estoque', daFazenda('gerente'), 'ok'],
  ] as const)('pedir %s', (tipo, autor, esperado) => {
    expect(codigo(decidirPedido(null, { tipo: 'pedir', pedido: { ...PEDIDO, tipo } }, por(autor)))).toBe(esperado);
  });

  it.each([
    ['transferencia', 'ok'],
    ['ajuste_estoque', 'ok'],
    ['compra_venda', 'acao_fora_do_perfil'],
    ['abate', 'acao_fora_do_perfil'],
  ] as const)('o gerente decidir %s: %s', (tipo, esperado) => {
    expect(codigo(decidirPedido({ ...PEDIDO, tipo }, { tipo: 'aprovar' }, por(daFazenda('gerente'))))).toBe(esperado);
    expect(podeDecidirPedido(tipo, 'gerente')).toBe(esperado === 'ok');
  });

  it('o dono aprova tudo, ninguém aprova o próprio pedido e o pedido respondido não muda', () => {
    const dono = por(daFazenda('admin'));
    expect(decidirPedido({ ...PEDIDO, tipo: 'abate' }, { tipo: 'aprovar' }, dono)).toMatchObject({
      valor: { situacao: 'aprovado', decididoPor: 'admin', decididoEm: AGORA, motivo: null },
    });
    const doGerente = { ...PEDIDO, solicitanteId: 'gerente' };
    expect(codigo(decidirPedido(doGerente, { tipo: 'aprovar' }, por(daFazenda('gerente'))))).toBe(
      'pedido_da_propria_pessoa',
    );
    expect(codigo(decidirPedido({ ...PEDIDO, situacao: 'aprovado' }, { tipo: 'aprovar' }, dono))).toBe(
      'situacao_nao_permite',
    );
    expect(codigo(decidirPedido(null, { tipo: 'aprovar' }, dono))).toBe('registro_nao_encontrado');
  });

  it.each([
    ['transferencia', daFazenda('gerente'), 'ok'],
    ['transferencia', daFazendaComExcecoes('gerente', { aprovar: 'desliga' }), 'acao_desligada_para_o_usuario'],
    ['transferencia', daFazenda('vaqueiro'), 'acao_fora_do_perfil'],
    ['transferencia', daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }), 'ok'],
    ['compra_venda', daFazenda('gerente'), 'acao_fora_do_perfil'],
    ['compra_venda', daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }), 'ok'],
    ['abate', daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }), 'ok'],
    ['ajuste_estoque', daFazendaComExcecoes('gerente', { aprovar: 'desliga' }), 'acao_desligada_para_o_usuario'],
    ['ajuste_estoque', daFazendaComExcecoes('capataz', { aprovar: 'liga' }), 'ok'],
    ['entrega', daMaxima('gestor_regiao'), 'ok'],
    ['entrega', daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }), 'acao_fora_do_perfil'],
  ] as const)('D-716 · decidir %s com o perfil %s: %s', (tipo, autor, esperado) => {
    expect(codigo(decidirPedido({ ...PEDIDO, tipo }, { tipo: 'aprovar' }, por(autor)))).toBe(esperado);
  });

  it('D-716 · a exceção também decide o que o papel não decidiria e não fura o próprio pedido', () => {
    expect(
      codigo(
        decidirPedido(
          { ...PEDIDO, tipo: 'abate', solicitanteId: 'outro' },
          { tipo: 'aprovar' },
          por(daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' })),
        ),
      ),
    ).toBe('ok');
    expect(
      codigo(
        decidirPedido(
          { ...PEDIDO, tipo: 'transferencia', solicitanteId: 'vaqueiro' },
          { tipo: 'aprovar' },
          por(daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' }, 'vaqueiro')),
        ),
      ),
    ).toBe('pedido_da_propria_pessoa');
  });

  it('D-716 · aprovar ligado na fazenda A não decide pedido da fazenda B', () => {
    const autor = daFazendaComExcecoes('vaqueiro', { aprovar: 'liga' });
    expect(codigo(decidirPedido({ ...PEDIDO, fazendaId: 'fazenda-2' }, { tipo: 'aprovar' }, por(autor)))).toBe(
      'sem_vinculo_com_a_fazenda',
    );
  });

  it('D-716 · a exceção de aprovar não vale para entrega e o dono decide os tipos do seu papel', () => {
    expect(podeDecidirPedido('transferencia', 'gerente', { aprovar: 'desliga' })).toBe(false);
    expect(podeDecidirPedido('compra_venda', 'vaqueiro', { aprovar: 'liga' })).toBe(true);
    expect(podeDecidirPedido('entrega', 'vaqueiro', { aprovar: 'liga' })).toBe(false);
    expect(podeDecidirPedido('transferencia', 'gerente')).toBe(true);
    expect(codigo(decidirPedido({ ...PEDIDO, tipo: 'abate' }, { tipo: 'aprovar' }, por(donoDaFazenda())))).toBe('ok');
    expect(codigo(decidirPedido({ ...PEDIDO, tipo: 'abate' }, { tipo: 'aprovar' }, por(daFazenda('admin'))))).toBe(
      'ok',
    );
  });

  it.each([
    ['transferencia', daFazenda('admin'), 'ok'],
    ['ajuste_estoque', daFazenda('admin'), 'ok'],
    ['transferencia', donoDaFazenda(), 'ok'],
    ['compra_venda', daFazenda('gerente'), 'ok'],
    ['entrega', daMaxima('consultor_responsavel'), 'ok'],
  ] as const)('D-058 · pedir %s pelo autor %s: %s', (tipo, autor, esperado) => {
    expect(codigo(decidirPedido(null, { tipo: 'pedir', pedido: { ...PEDIDO, tipo } }, por(autor)))).toBe(esperado);
  });

  it('rejeitar pede motivo', () => {
    const dono = por(daFazenda('admin'));
    expect(codigo(decidirPedido(PEDIDO, { tipo: 'rejeitar', motivo: ' ' }, dono))).toBe('motivo_obrigatorio');
    expect(decidirPedido(PEDIDO, { tipo: 'rejeitar', motivo: ' não ' }, dono)).toMatchObject({
      valor: { situacao: 'rejeitado', motivo: 'não' },
    });
  });
});
