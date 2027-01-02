import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { configure, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirFazendaComBanco, bancoDeTeste, FAZENDA_NO_BANCO } from './bancoDaFazendaDeTeste.ts';
import { lerExtratoDaFazenda } from './extratoDaFazenda.ts';

configure({ asyncUtilTimeout: 5_000 });

const CAMINHO = 'f1/evento-1/painel.jpg';
const ITEM = { data: '2026-12-21', visita: 'Serra Dourada', categoria: 'km', valor: 120, fotoCaminho: CAMINHO };
const respostaDaFuncao = (valor: unknown) => ({ ok: true, ['dados']: valor });
const EXTRATO = { 'extrato-de-despesas': respostaDaFuncao({ itens: [ITEM], documento: null }) };
const FOTO_DO_CAMPO = { [`campo-fotos/${CAMINHO}`]: { signedURL: '/object/sign/painel?token=t' } };
const QUEM_VE: ReadonlyArray<PapelDaPessoaNaFazenda> = ['dono_cliente', 'admin', 'gerente'];

describe('SAA-267 · placar 19 e 22 · a foto do painel no extrato de despesas', () => {
  it.each(QUEM_VE)('%s continua abrindo a foto da despesa de km', async (papel) => {
    abrirFazendaComBanco({ papel, trecho: 'despesas', respostas: { ...EXTRATO, ...FOTO_DO_CAMPO } });
    const recibo = await screen.findByRole('link', { name: 'Ver recibo' });
    expect(recibo.getAttribute('href')).toContain('/storage/v1/object/sign/painel?token=t');
  });

  it('foto que o servidor não libera some sem derrubar a despesa', async () => {
    const { cliente } = bancoDeTeste({ ...FAZENDA_NO_BANCO, ...EXTRATO });
    const lido = await lerExtratoDaFazenda(cliente, 'f1', '2026-12-01');
    expect(lido).toMatchObject({ ok: true, valor: { total: 120, itens: [{ valor: 120, fotoUrl: null }] } });
  });

  it('quem não vê valores não recebe o extrato nem pede a foto', async () => {
    const respostas = { ...FAZENDA_NO_BANCO, ...EXTRATO, ...FOTO_DO_CAMPO, 'rpc/ve_valores_em_reais': false };
    const { cliente, pedidos } = bancoDeTeste(respostas);
    const lido = await lerExtratoDaFazenda(cliente, 'f1', '2026-12-01');
    expect(lido).toEqual({ ok: false, erro: { codigo: 'sem_permissao' } });
    expect(pedidos).toHaveLength(1);
  });
});
