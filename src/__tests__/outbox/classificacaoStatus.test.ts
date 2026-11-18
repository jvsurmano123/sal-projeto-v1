/**
 * Issue #54: o PostgrestError real NÃO tem `status` (só code/details/hint/message).
 * A classificação precisa funcionar pelos códigos e, quando o executor anexa o
 * status da resposta HTTP, também pelo status.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { resetIdbStore, mockSupabase } from '../setup';
import { classificarErroOutbox, motivoAmigavel } from '@/lib/outbox/classificacao';
import { erroDaResposta } from '@/lib/outbox/erroDaResposta';
import { executoresSuplementosConfinamentoReposicao as executoresSuplementos } from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import { executoresRebanho } from '@/lib/outbox/executores/rebanho';
import type { PayloadMorte } from '@/lib/outbox/executores/rebanho';
import type { ItemOutbox } from '@/lib/outbox/tipos';

/** Mesma forma do PostgrestError do postgrest-js 2.x: sem `status`. */
function postgrestError(code: string, message = 'erro', extra: Record<string, string> = {}) {
  return Object.assign(new Error(message), { name: 'PostgrestError', code, details: '', hint: '', ...extra });
}

describe('códigos permanentes sem status (critério 1 e 2)', () => {
  it.each(['PGRST202', 'PGRST205', 'PGRST102', '42883', '42P01', '3F000', '23P01'])(
    '%s é permanente',
    (code) => {
      expect(classificarErroOutbox(postgrestError(code))).toBe('permanente');
    },
  );

  it('também com objeto simples (code/details/hint/message)', () => {
    expect(
      classificarErroOutbox({ code: 'PGRST202', details: 'x', hint: 'y', message: 'Could not find the function' }),
    ).toBe('permanente');
  });

  it('23505 é permanente com mensagem clara em pt-BR', () => {
    const e = postgrestError('23505', 'duplicate key value violates unique constraint "x"');
    expect(classificarErroOutbox(e)).toBe('permanente');
    expect(motivoAmigavel(e)).toMatch(/já existe|duplicad/i);
  });

  it.each(['PGRST202', 'PGRST205', 'PGRST102', '42883', '42P01', '3F000', '23P01'])(
    '%s tem mensagem amigável em pt-BR (sem o texto cru)',
    (code) => {
      const msg = motivoAmigavel(postgrestError(code, 'raw english message'));
      expect(msg).not.toMatch(/raw english message/);
      expect(msg.length).toBeGreaterThan(10);
    },
  );
});

describe('status anexado (critério 3)', () => {
  const comStatus = (status: number) => Object.assign(new Error('falha qualquer'), { status });

  it.each([400, 403, 404, 409])('%i é permanente', (s) => {
    expect(classificarErroOutbox(comStatus(s))).toBe('permanente');
  });
  it.each(['40001', '40P01', '55P03', '57014'])(
    '409 com código temporário %s (serialização/deadlock/lock) é temporário, não permanente',
    (code) => {
      const e = erroDaResposta(postgrestError(code, 'could not serialize access'), 409);
      expect(classificarErroOutbox(e)).toBe('temporario');
    },
  );
  it('409 sem código temporário continua permanente', () => {
    const e = erroDaResposta(postgrestError('23505', 'duplicate key'), 409);
    expect(classificarErroOutbox(e)).toBe('permanente');
  });
  it('401 é sem-sessao', () => expect(classificarErroOutbox(comStatus(401))).toBe('sem-sessao'));
  it.each([408, 429, 500, 503])('%i é temporario', (s) => {
    expect(classificarErroOutbox(comStatus(s))).toBe('temporario');
  });

  it('erroDaResposta anexa o status ao erro do PostgREST', () => {
    const e = erroDaResposta(postgrestError('XX000', 'boom'), 400) as Error & { status?: number; code?: string };
    expect(e.status).toBe(400);
    expect(e.code).toBe('XX000');
    expect(e.message).toBe('boom');
    expect(classificarErroOutbox(e)).toBe('permanente');
  });

  it('erroDaResposta ignora status 0/ausente e mantém o erro original (rede)', () => {
    const rede = new TypeError('Failed to fetch');
    expect(erroDaResposta(rede, 0)).toBe(rede);
    expect(erroDaResposta(rede, undefined)).toBe(rede);
    expect(classificarErroOutbox(erroDaResposta(rede, 0))).toBe('sem-rede');
  });
});

describe('executor de morte repassa status (critério 4)', () => {
  beforeEach(() => resetIdbStore());
  const morte: PayloadMorte = {
    farm_id: 'f',
    input: { lot_id: 'l', quantity: 1, death_date: '2026-11-10', cause: 'doenca', idempotency_key: 'i' },
    registered_by: 'u',
    registered_by_name: 'P',
    lote_nome: 'R',
  };
  const item = { id: 'i', seq: 1, tipo: 'morte', payload: morte, estado: 'enviando', tentativas: 0, proximaTentativa: 0, criadoEm: 0 } as ItemOutbox<PayloadMorte>;
  const exec = executoresRebanho.find((x) => x.tipo === 'morte')!;

  async function classe(status: number, code = 'XX000') {
    mockSupabase.rpc.mockResolvedValue({ data: null, error: postgrestError(code), status });
    const erro = await exec.executar(morte, item, { tentativa: 1 }).catch((e) => e);
    return classificarErroOutbox(erro);
  }

  it.each([400, 403, 404])('%i vira permanente', async (s) => expect(await classe(s)).toBe('permanente'));
  it.each([429, 503])('%i vira temporario', async (s) => expect(await classe(s)).toBe('temporario'));
  it('401 vira sem-sessao', async () => expect(await classe(401)).toBe('sem-sessao'));
});

describe('23505 de idempotência = já aplicado (issue #54, critério de reenvio)', () => {
  const dup = (constraint: string) =>
    postgrestError('23505', `duplicate key value violates unique constraint "${constraint}"`, {
      details: 'Key (idempotency_key)=(x) already exists.',
    });
  const item = (tipo: string, payload: unknown) =>
    ({ id: 'i', seq: 1, tipo, payload, estado: 'enviando', tentativas: 1, proximaTentativa: 0, criadoEm: 0 }) as ItemOutbox;

  beforeEach(() => resetIdbStore());

  const morte = { farm_id: 'f', input: { lot_id: 'l', quantity: 1, death_date: '2026-11-10', cause: 'doenca' }, registered_by: 'u', registered_by_name: 'P' };
  const nasc = { farm_id: 'f', input: { pasture_id: 'p', birth_date: '2026-11-10', details: [{ breed_id: 'b', sex: 'macho', quantity: 1 }] }, lote_previsto_id: null };
  const batida = { batch_name: 'B', batch_date: '2026-11-17', supplement_id: 's', farm_id: 'f', ingredients: [] };

  const casos: [string, unknown, string][] = [
    ['morte', morte, 'mortes_idempotency_key_key'],
    ['nascimento', nasc, 'births_idempotency_key_key'],
    ['batida', batida, 'batches_idempotency_key_key'],
  ];

  it.each(casos)('%s: 23505 da chave de idempotência (409) resolve como sucesso', async (tipo, payload, constraint) => {
    mockSupabase.rpc.mockResolvedValue({ data: null, error: dup(constraint), status: 409 });
    const exec = [...executoresRebanho, ...executoresSuplementos].find((x) => x.tipo === tipo)!;
    await expect(exec.executar(payload as never, item(tipo, payload), { tentativa: 2 })).resolves.toBeUndefined();
  });

  it.each(casos)('%s: 23505 de OUTRA restrição continua permanente', async (tipo, payload) => {
    const outro = postgrestError('23505', 'duplicate key value violates unique constraint "lots_um_ativo_por_pasto"');
    mockSupabase.rpc.mockResolvedValue({ data: null, error: outro, status: 409 });
    const exec = [...executoresRebanho, ...executoresSuplementos].find((x) => x.tipo === tipo)!;
    const erro = await exec.executar(payload as never, item(tipo, payload), { tentativa: 2 }).catch((e) => e);
    expect(classificarErroOutbox(erro)).toBe('permanente');
  });
});
