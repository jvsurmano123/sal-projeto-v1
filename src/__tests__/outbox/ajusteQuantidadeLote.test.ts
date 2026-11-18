/**
 * Issue #34: ajuste de quantidade do lote não desfaz mortes/nascimentos.
 * - integração (outbox real + servidor com estado): 100 → morte de 5 → edição;
 * - borda 1: item que falhou ANTES de o formulário ler a base não causa falso conflito;
 * - borda 5: o formulário genérico de Corrigir não expõe os campos internos do ajuste.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockSupabase, resetIdbStore } from '../setup';
import { camposEditaveis, camposIdentificadores, montarPayloadCorrigido, payloadAjusteConfirmado } from '@/features/pendencias/lib/estadoItem';
import { montarOutboxDeTeste } from './outboxDeTeste';

interface Servidor {
  lote: { animal_count: number };
  perderRespostaDoAjuste: boolean;
  recusarMorte: boolean;
  chaves: Set<string>;
  rpcs: string[];
}

/**
 * Servidor falso com estado: o lote L1 muda de verdade com as RPCs. O ajuste imita a
 * `ajustar_quantidade_lote` da migração 0047 (base esperada + chave de idempotência).
 */
function servidor(inicial = 100): Servidor {
  const s: Servidor = { lote: { animal_count: inicial }, perderRespostaDoAjuste: false, recusarMorte: false, chaves: new Set(), rpcs: [] };
  mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u' } } } });
  mockSupabase.rpc.mockImplementation(async (nome: string, args: Record<string, unknown>) => {
    s.rpcs.push(nome);
    if (nome === 'registrar_morte') {
      if (s.recusarMorte) return { data: null, error: { code: '42501', message: 'rls' }, status: 403 };
      s.lote.animal_count -= Number(args.p_quantity);
      return { data: { success: true, code: 'OK' }, error: null };
    }
    if (nome === 'ajustar_quantidade_lote') {
      const chave = args.p_idempotency_key as string | undefined;
      if (chave && s.chaves.has(chave)) return { data: { success: true, code: 'IDEMPOTENT' }, error: null };
      const base = args.p_quantidade_base as number | undefined;
      if (typeof base === 'number' && base !== s.lote.animal_count) {
        return {
          data: { success: false, code: 'CONFLITO_QUANTIDADE', message: 'O lote mudou desde que você abriu o formulário; revise a contagem.' },
          error: null,
        };
      }
      s.lote.animal_count = Number(args.p_nova_quantidade);
      if (chave) s.chaves.add(chave);
      if (s.perderRespostaDoAjuste) {
        s.perderRespostaDoAjuste = false;
        return { data: null, error: Object.assign(new Error('Failed to fetch'), { name: 'TypeError' }) };
      }
      return { data: { success: true, code: 'OK' }, error: null };
    }
    return { data: { success: true }, error: null };
  });
  return s;
}

const MORTE = (quantidade: number) => ({
  farm_id: 'f1',
  registered_by: 'u1',
  registered_by_name: 'Peão',
  input: { lot_id: 'L1', quantity: quantidade, death_date: '2026-11-10', cause: 'doenca' },
});
const AJUSTE = (nova: number, base?: number, extra: Record<string, unknown> = {}) => ({
  lote_id: 'L1',
  nova_quantidade: nova,
  motivo: 'contagem',
  ...(base === undefined ? {} : { quantidade_base: base }),
  ...extra,
});

beforeEach(() => {
  resetIdbStore();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('integração: 100 → morte de 5 → edição de quantidade (issue #34)', () => {
  it('formulário aberto ANTES da morte (base 100): a morte sobe, o ajuste vira conflito e o total fica 95', async () => {
    const srv = servidor(100);
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;
    await outbox.enfileirar('morte', MORTE(5));
    await outbox.enfileirar('lote_ajustar_quantidade', AJUSTE(90, 100));
    ambiente.internet = true;
    await outbox.processarAgora();

    // Total explicado só pela morte; o ajuste velho NÃO gravou o saldo absoluto.
    expect(srv.lote.animal_count).toBe(95);
    expect(srv.rpcs).toEqual(['registrar_morte', 'ajustar_quantidade_lote']); // o servidor recusou o ajuste (base 100 ≠ 95)
    const pendencias = await outbox.listarPendencias();
    expect(pendencias).toHaveLength(1);
    expect(pendencias[0]).toMatchObject({ tipo: 'lote_ajustar_quantidade', estado: 'falhou', erro: { codigo: 'CONFLITO_QUANTIDADE' } });
  });

  it('formulário aberto DEPOIS da morte (base 95): envio na ordem, total final 90', async () => {
    const srv = servidor(100);
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;
    await outbox.enfileirar('morte', MORTE(5));
    await outbox.enfileirar('lote_ajustar_quantidade', AJUSTE(90, 95));
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(srv.lote.animal_count).toBe(90);
    expect(await outbox.listarPendencias()).toHaveLength(0);
  });

  it('reenvio após resposta perdida do ajuste: não reaplica e não desfaz movimento novo', async () => {
    const srv = servidor(95);
    srv.perderRespostaDoAjuste = true;
    const { outbox, ambiente } = montarOutboxDeTeste();
    await outbox.enfileirar('lote_ajustar_quantidade', AJUSTE(90, 95));
    await outbox.processarAgora();
    expect(srv.lote.animal_count).toBe(90); // gravou, mas a resposta se perdeu
    // Outro aparelho registra uma morte de 2 antes do reenvio.
    srv.lote.animal_count = 88;
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(srv.lote.animal_count).toBe(88); // o reenvio NÃO voltou para 90
  });
});

describe('borda 1: item que falhou antes de o formulário ler a base não causa falso conflito', () => {
  async function morteRecusadaDepoisAjuste(ajuste: Record<string, unknown>) {
    const srv = servidor(100);
    // A morte M é recusada de vez (RLS) ANTES de o formulário abrir: o lote do aparelho voltou a 100.
    srv.recusarMorte = true;
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;
    const morte = await outbox.enfileirar('morte', MORTE(5));
    ambiente.internet = true;
    await outbox.processarAgora();
    expect((await outbox.listarPendencias())[0]).toMatchObject({ id: morte.id, estado: 'falhou' });
    // Formulário aberto agora: base 100 (a morte falha não conta), nada pendente na base.
    await outbox.enfileirar('lote_ajustar_quantidade', AJUSTE(90, 100, ajuste));
    await outbox.processarAgora();
    return srv;
  }

  it('itens_na_base vazio: o ajuste (base 100 = servidor 100) é aplicado, sem falso CONFLITO_QUANTIDADE', async () => {
    const srv = await morteRecusadaDepoisAjuste({ itens_na_base: [] });
    expect(srv.lote.animal_count).toBe(90);
  });

  it('item antigo (sem itens_na_base) mantém o comportamento anterior (desconta todos os falhos)', async () => {
    const srv = await morteRecusadaDepoisAjuste({});
    expect(srv.lote.animal_count).toBe(100); // conflito: 100 − (−5) = 105 ≠ 100
  });

  it('formulário aberto ANTES da falha (morte pendente na base) e a morte falha: base 95 confere com o servidor 100', async () => {
    const srv = servidor(100);
    srv.recusarMorte = true;
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;
    const morte = await outbox.enfileirar('morte', MORTE(5));
    await outbox.enfileirar('lote_ajustar_quantidade', AJUSTE(90, 95, { itens_na_base: [morte.id] }));
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(srv.lote.animal_count).toBe(90);
  });
});

describe('borda 5: Corrigir não expõe os campos internos do ajuste', () => {
  const payload = { lote_id: 'L1', nova_quantidade: 12, motivo: 'contagem', quantidade_base: 10, apos_edicao: true, nome: 'Recria' };

  it('quantidade_base e apos_edicao não são editáveis; aparecem como somente leitura', () => {
    const editaveis = camposEditaveis(payload).map(([k]) => k);
    expect(editaveis).toEqual(expect.arrayContaining(['nova_quantidade', 'motivo', 'nome']));
    expect(editaveis).not.toContain('quantidade_base');
    expect(editaveis).not.toContain('apos_edicao');
    expect(camposIdentificadores(payload).map(([k]) => k)).toEqual(expect.arrayContaining(['lote_id', 'quantidade_base', 'apos_edicao']));
  });

  it('salvar a correção mantém quantidade_base e apos_edicao como estavam', () => {
    const r = montarPayloadCorrigido(
      { tipo: 'lote_ajustar_quantidade', payload },
      { nova_quantidade: '15', motivo: 'recontagem', nome: 'Recria' },
    );
    expect(r).toEqual({ ok: true, payload: { ...payload, nova_quantidade: 15, motivo: 'recontagem' } });
  });
});

describe('borda 4 e rebase: payloadAjusteConfirmado', () => {
  it('não recebe `tipo` e rebaseia na contagem atual do servidor (nunca remove a base)', () => {
    expect(payloadAjusteConfirmado.length).toBe(2);
    expect(payloadAjusteConfirmado({ lote_id: 'L1', nova_quantidade: 12, quantidade_base: 10, itens_na_base: ['a'] }, 8)).toEqual({
      lote_id: 'L1',
      nova_quantidade: 12,
      quantidade_base: 8,
      itens_na_base: [],
    });
    expect(
      payloadAjusteConfirmado({ lote_id: 'L1', ajuste_quantidade: { nova_quantidade: 12, quantidade_base: 10, itens_na_base: ['a'] } }, 8),
    ).toEqual({ lote_id: 'L1', ajuste_quantidade: { nova_quantidade: 12, quantidade_base: 8, itens_na_base: [] } });
  });
});

describe('cenário da revisão: resposta perdida, outro aparelho move cabeças, usuário confirma o conflito', () => {
  it('"Aplicar mesmo assim" rebaseado NÃO sobrescreve o movimento do outro aparelho depois da confirmação', async () => {
    const srv = servidor(100);
    const { outbox, ambiente } = montarOutboxDeTeste();
    const item = await outbox.enfileirar('lote_ajustar_quantidade', AJUSTE(90, 95));
    await outbox.processarAgora();
    expect((await outbox.listarPendencias())[0]).toMatchObject({ estado: 'falhou', erro: { codigo: 'CONFLITO_QUANTIDADE' } });
    // O usuário vê "atual = 100" e confirma: base passa a ser 100. Antes do envio, outro aparelho registra morte (100 → 97).
    ambiente.internet = false;
    await outbox.corrigir(item.id, payloadAjusteConfirmado(AJUSTE(90, 95) as Record<string, unknown>, 100));
    srv.lote.animal_count = 97;
    ambiente.internet = true;
    await outbox.processarAgora();
    // O servidor recusa de novo (97 ≠ 100): nada é sobrescrito em silêncio.
    expect(srv.lote.animal_count).toBe(97);
    expect((await outbox.listarPendencias())[0]).toMatchObject({ estado: 'falhou', erro: { codigo: 'CONFLITO_QUANTIDADE' } });
  });
});
