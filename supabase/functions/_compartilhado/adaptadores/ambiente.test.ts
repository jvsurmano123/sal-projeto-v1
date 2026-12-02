import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { lerAmbienteDoServidor } from './ambiente.ts';

Deno.test('ENG-170 · o ambiente do servidor vem das variáveis do Supabase', async (t) => {
  await t.step('lê a URL e a chave anônima injetadas pelo runtime', () => {
    const variaveis: Record<string, string> = { SUPABASE_URL: 'http://kong:8000', SUPABASE_ANON_KEY: 'anon' };

    assert.deepEqual(
      lerAmbienteDoServidor((nome) => variaveis[nome]),
      { urlDoSupabase: 'http://kong:8000', chaveAnonima: 'anon' },
    );
  });

  await t.step('variável ausente é defeito de configuração, com o nome dela e sem valor', () => {
    assert.throws(
      () => lerAmbienteDoServidor((nome) => (nome === 'SUPABASE_URL' ? 'http://kong:8000' : undefined)),
      (erro: unknown) =>
        erro instanceof ErroInterno && erro.message === 'variável de ambiente SUPABASE_ANON_KEY ausente',
    );
  });
});
