import assert from 'node:assert/strict';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { lerEventosDoRebanhoPaginados } from './eventosDoRebanhoSupabase.ts';
import { relogioDoServidor as relogio } from './relogio.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const DIA_DO_EVENTO = diasAtras(30);
const INICIO_DO_PERIODO = diasAtras(39);

function diasAtras(dias: number): string {
  return new Date(relogio.agora() - dias * 86_400_000).toISOString().slice(0, 10);
}

Deno.test({
  name: 'E16.2.1 · o servidor lê do banco o evento de rebanho do período',
  ignore: URL === '' || CHAVE === '',
  async fn() {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    const lote = await cliente.from('lote').select('id, fazenda_id').limit(1).maybeSingle();
    assert.equal(lote.error, null);
    if (lote.data === null) throw new Error('o banco local não tem lote');
    const usuario = await cliente.from('usuario').select('id').limit(1).maybeSingle();
    assert.equal(usuario.error, null);
    if (usuario.data === null) throw new Error('o banco local não tem usuário');
    const id = 'e16e0000-0000-4000-8000-000000000001';
    const { error } = await cliente.from('evento').insert({
      id,
      fazenda_id: lote.data.fazenda_id,
      tipo: 'morte',
      dia_fato: DIA_DO_EVENTO,
      registrado_em: `${DIA_DO_EVENTO}T10:00:00Z`,
      autor_id: usuario.data.id,
      origem: 'app_campo',
      payload: { loteId: lote.data.id, cabecas: 1 },
      payload_versao: 3,
      situacao: 'aceito',
      regra_versao: '2',
    });
    assert.equal(error, null);
    const eventos = await lerEventosDoRebanhoPaginados(cliente, lote.data.fazenda_id, INICIO_DO_PERIODO);
    assert.ok(eventos?.some((evento) => evento.id === id));
    await cliente.from('evento').delete().eq('id', id);
  },
});
