import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { falhaDoEstoqueNoBanco } from './estoqueDaFazendaSupabase.ts';

Deno.test('D-963 · insumo fora do catálogo vigente (P0002) vira a falha de negócio catalogo_sem_o_insumo', () => {
  assert.deepEqual(falhaDoEstoqueNoBanco({ code: 'P0002', message: 'catalogo_sem_o_insumo' }, 'criar o insumo'), {
    tipo: 'regra',
    erros: [{ codigo: 'catalogo_sem_o_insumo' }],
  });
});

Deno.test('D-870 · preço já informado (P0002) vira a falha de negócio entrada_sem_preco_pendente', () => {
  assert.deepEqual(falhaDoEstoqueNoBanco({ code: 'P0002', message: 'entrada_sem_preco_pendente' }, 'completar'), {
    tipo: 'regra',
    erros: [{ codigo: 'entrada_sem_preco_pendente' }],
  });
});

Deno.test('D-068 · insumo ativo com o mesmo nome na fazenda (23505) vira insumo_ja_cadastrado', () => {
  assert.deepEqual(falhaDoEstoqueNoBanco({ code: '23505', message: 'duplicate key' }, 'criar o insumo'), {
    tipo: 'regra',
    erros: [{ codigo: 'insumo_ja_cadastrado' }],
  });
});

Deno.test('ENG-103 · outro erro do banco é defeito interno, sem vazar a mensagem', () => {
  assert.throws(
    () => falhaDoEstoqueNoBanco({ code: '42501', message: 'permission denied' }, 'criar o insumo'),
    (erro: unknown) => erro instanceof ErroInterno && !erro.message.includes('permission denied'),
  );
  assert.throws(
    () => falhaDoEstoqueNoBanco({ code: 'P0002', message: 'outra coisa' }, 'criar o insumo'),
    (erro: unknown) => erro instanceof ErroInterno,
  );
});
