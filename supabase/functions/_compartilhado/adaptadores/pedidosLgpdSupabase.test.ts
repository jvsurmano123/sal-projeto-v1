import assert from 'node:assert/strict';
import { corpoDaAnonimizacao } from './pedidosLgpdSupabase.ts';

Deno.test('E16 · a conta do Auth perde o dado pessoal pela API de administração', async (t) => {
  await t.step('cada chave de user_metadata vai como null (o GoTrue apaga a chave)', () => {
    const corpo = corpoDaAnonimizacao(
      { user_metadata: { full_name: 'Maria', apelido: 'Mari' }, app_metadata: {} },
      'u1',
    );
    assert.deepEqual(corpo.user_metadata, { full_name: null, apelido: null });
  });

  await t.step('app_metadata perde o que não é do sistema e mantém provider e providers', () => {
    const corpo = corpoDaAnonimizacao(
      { user_metadata: {}, app_metadata: { provider: 'email', providers: ['email'], full_name: 'Maria' } },
      'u1',
    );
    assert.deepEqual(corpo.app_metadata, { full_name: null });
  });

  await t.step('o e-mail vira o endereço inválido do titular e a conta é banida', () => {
    const corpo = corpoDaAnonimizacao({ user_metadata: {}, app_metadata: {} }, '0b000000-0000-4000-8000-0000000000e1');
    assert.equal(corpo.email, 'anonimizado+0b000000-0000-4000-8000-0000000000e1@invalido.local');
    assert.equal(corpo.ban_duration, '876000h');
  });
});
