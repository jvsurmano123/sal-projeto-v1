import assert from 'node:assert/strict';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { ITENS_DAS_MIL_SANIDADES, MIL_SANIDADES, montarFazendaComMilSanidades } from './cenarioDasMilSanidades.ts';
import { lerSanidades } from './sanidadesDoMotorSupabase.ts';
import { LINHAS_POR_PAGINA } from './todasAsPaginas.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

Deno.test({
  name: 'D2.4.2 · a leitura sanitária de uma fazenda grande não perde linhas no corte de 1000',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    await montarFazendaComMilSanidades(cliente);

    await t.step('sem paginar, o PostgREST corta a RPC e a view em 1000 linhas', async () => {
      const chaves = await cliente.rpc('chaves_sanitarias_aplicadas', {
        p_fazenda_id: MIL_SANIDADES.fazenda,
        p_ano: MIL_SANIDADES.ano,
      });
      assert.equal(chaves.error, null);
      assert.equal(chaves.data.length, LINHAS_POR_PAGINA);
      const calendario = await cliente
        .from('calendario_sanitario_item_vigente')
        .select('id')
        .eq('fazenda_id', MIL_SANIDADES.fazenda)
        .eq('ano', MIL_SANIDADES.ano);
      assert.equal(calendario.error, null);
      assert.equal(calendario.data.length, LINHAS_POR_PAGINA);
    });

    await t.step('o adaptador devolve os 1008 itens, todos aplicados', async () => {
      const lidas = await lerSanidades(cliente, MIL_SANIDADES.fazenda, MIL_SANIDADES.ano);
      assert.ok(lidas.ok);
      assert.equal(lidas.valor.length, ITENS_DAS_MIL_SANIDADES);
      assert.equal(new Set(lidas.valor.map((item) => item.itemId)).size, ITENS_DAS_MIL_SANIDADES);
      assert.deepEqual(
        lidas.valor.filter((item) => !item.aplicada),
        [],
      );
    });
  },
});
