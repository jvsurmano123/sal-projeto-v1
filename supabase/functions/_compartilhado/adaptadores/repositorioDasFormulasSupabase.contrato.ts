import assert from 'node:assert/strict';
import { casosDoContratoDoRepositorioDasFormulas } from '@central/aplicacao/testes';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarFixturesDoContratoDasFormulas } from './repositorioDasFormulasSupabase.fixtures.ts';
import { criarRepositorioDasFormulasSupabase } from './repositorioDasFormulasSupabase.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE_DESERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

Deno.test({
  name: 'ENG-223 · D-084 · o repositório das fórmulas no Supabase cumpre o contrato da porta',
  ignore: URL === '' || CHAVE_DESERVICO === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE_DESERVICO });
    const cenario = await criarFixturesDoContratoDasFormulas(cliente);
    const abrir = () => Promise.resolve(criarRepositorioDasFormulasSupabase(cliente, cenario.consultorId));

    for (const caso of casosDoContratoDoRepositorioDasFormulas(abrir, cenario)) {
      await t.step(caso.nome, caso.verificar);
    }

    const lidas = await abrir().then((repositorio) => repositorio.ler(cenario.fazendaId));
    assert.ok(lidas.ok, 'a leitura final do contrato falhou');
    assert.ok(lidas.valor.length >= 1, 'nenhuma fórmula ficou gravada na fazenda do contrato');
  },
});
