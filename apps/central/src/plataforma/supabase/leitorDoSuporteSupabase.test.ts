import type { Database } from '@central/contratos';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { criarSuporteSupabase } from './leitorDoSuporteSupabase.ts';

const CHAMADO = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const URL_ASSINADA = 'https://projeto.supabase.co/storage/v1/object/sign/anexos/chamado/captura.jpg?token=teste';

function suporteCom(responder: (corpo: unknown) => Response) {
  const pedidos: Array<{ readonly endereco: string; readonly corpo: unknown }> = [];
  const cliente = createClient<Database, 'central'>('https://projeto.supabase.co', 'chave-publica-de-teste', {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (entrada, iniciar) => {
        const corpo: unknown = typeof iniciar?.body === 'string' ? JSON.parse(iniciar.body) : undefined;
        pedidos.push({ endereco: entrada instanceof Request ? entrada.url : entrada.toString(), corpo });
        return Promise.resolve(responder(corpo));
      },
    },
  });
  return { suporte: criarSuporteSupabase(cliente), pedidos };
}

describe('D-999 · a captura do chamado vem por URL assinada pelo servidor', () => {
  it('pede a URL à função ler-captura-do-chamado e mostra a imagem', async () => {
    const { suporte, pedidos } = suporteCom(() => Response.json({ ok: true, ['dados']: { url: URL_ASSINADA } }));
    expect(await suporte.lerCaptura(CHAMADO)).toEqual({ ok: true, valor: { tipo: 'imagem', url: URL_ASSINADA } });
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]?.endereco).toContain('/functions/v1/ler-captura-do-chamado');
    expect(pedidos[0]?.corpo).toEqual({ chamadoId: CHAMADO });
  });

  it('sem captura mostra "sem captura"; recusa da função vira falha', async () => {
    const sem = suporteCom(() => Response.json({ ok: true, ['dados']: { url: null } }));
    expect(await sem.suporte.lerCaptura(CHAMADO)).toEqual({ ok: true, valor: { tipo: 'sem_captura' } });
    const recusa = suporteCom(() =>
      Response.json({ ok: false, erros: [{ codigo: 'chamado_de_outra_pessoa' }] }, { status: 403 }),
    );
    expect(await recusa.suporte.lerCaptura(CHAMADO)).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
  });
});
