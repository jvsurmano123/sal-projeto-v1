/**
 * Issue #42: nascimento em pasto vazio cria um lote provisório com id local
 * (não-uuid). Ele não pode alimentar nenhuma escrita (22P02 no servidor).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { resetIdbStore, mockSupabase } from '../setup';
import { executoresRebanho } from '@/lib/outbox/executores/rebanho';
import type { PayloadNascimento } from '@/lib/outbox/executores/rebanho';
import {
  executorAbastecimento,
  executorTransferencia,
} from '@/lib/outbox/executores/campoETransferencia';
import { aplicarEfeitos, calcularVisaoOtimista, confirmarEfeitos, criarBancoLocalFalso } from '@/lib/outbox/otimista';
import { motivoAmigavel, classificarErroOutbox } from '@/lib/outbox/classificacao';
import { ErroPermanente } from '@/lib/outbox/erros';
import type { ItemOutbox } from '@/lib/outbox/tipos';
import { isLoteProvisorio, lotesParaEscrita } from '@/entities/lots/provisorio';
import { lotesDaRotaDeCampo } from '@/features/field/lib/rotaCampo';

const ID_LOCAL = 'nascimento-chave-1';
const UUID = '3f2b8a0e-5c1d-4e7a-9b36-0d1f2a3b4c5d';

function item<P>(tipo: string, payload: P, id = 'item-1'): ItemOutbox<P> {
  return { id, seq: 1, tipo, payload, estado: 'enviando', tentativas: 0, proximaTentativa: 0, criadoEm: 0 };
}
function executor(tipo: string) {
  const e = executoresRebanho.find((x) => x.tipo === tipo);
  if (!e) throw new Error(tipo);
  return e;
}

const nascimentoPastoVazio: PayloadNascimento = {
  farm_id: 'fazenda-1',
  input: {
    pasture_id: 'pasto-1',
    birth_date: '2026-11-11',
    details: [{ breed_id: 'raca-1', sex: 'macho', quantity: 2 }],
    idempotency_key: 'chave-1',
  },
  registered_by: 'u1',
  registered_by_name: 'Peão',
  lote_previsto_id: null,
  pasto_nome: 'Baixada',
};

beforeEach(() => {
  resetIdbStore();
  mockSupabase.rpc.mockReset();
  mockSupabase.from.mockReset();
});

describe('lote provisório do nascimento', () => {
  it('o efeito lote_novo marca o lote com _provisorio: true', () => {
    const [efeito] = executor('nascimento').efeitos?.(nascimentoPastoVazio) ?? [];
    expect(efeito).toMatchObject({ tipo: 'lote_novo', lote: { id: ID_LOCAL, _provisorio: true } });
  });

  it('a marca chega à linha gravada no banco local e à visão calculada', async () => {
    const efeitos = executor('nascimento').efeitos?.(nascimentoPastoVazio) ?? [];
    const banco = criarBancoLocalFalso();
    await aplicarEfeitos(banco, 'item-1', efeitos);
    expect(banco.linha('lots', ID_LOCAL)).toMatchObject({ _provisorio: true, _otimista: true });

    const visao = calcularVisaoOtimista([], efeitos.map((e) => ({ ...e, itemId: 'item-1' })));
    expect(visao[0]).toMatchObject({ id: ID_LOCAL, _provisorio: true });
  });

  it('ao confirmar o envio, a linha local perde a marca _provisorio (e _otimista)', async () => {
    const efeitos = executor('nascimento').efeitos?.(nascimentoPastoVazio) ?? [];
    const banco = criarBancoLocalFalso();
    await aplicarEfeitos(banco, 'item-1', efeitos);
    expect(banco.linha('lots', ID_LOCAL)).toMatchObject({ _provisorio: true });

    await confirmarEfeitos(banco, 'item-1', efeitos);
    const linha = banco.linha('lots', ID_LOCAL) as Record<string, unknown>;
    expect(linha).toBeDefined();
    expect(linha._provisorio).toBeUndefined();
    expect(linha._otimista).toBeUndefined();
  });

  it('seletor de escrita esconde o provisório e mantém os reais', () => {
    const lotes = [
      { id: UUID, name: 'Real' },
      { id: ID_LOCAL, name: 'Bezerros - Baixada', _provisorio: true },
    ];
    expect(isLoteProvisorio(lotes[1])).toBe(true);
    expect(isLoteProvisorio(lotes[0])).toBe(false);
    expect(lotesParaEscrita(lotes).map((l) => l.id)).toEqual([UUID]);
  });

  it('a rota do Modo Campo (abastecimento) não oferece o lote provisório', () => {
    const lotes = [
      { id: ID_LOCAL, pasture_id: 'pasto-1', _provisorio: true },
      { id: UUID, pasture_id: 'pasto-2' },
    ] as never;
    expect(lotesDaRotaDeCampo(lotes).map((l) => l.id)).toEqual([UUID]);
  });
});

describe('guarda de id local nos executores (sem chamar o Supabase)', () => {
  async function recusa(promessa: Promise<unknown>) {
    const erro = (await promessa.catch((e) => e)) as ErroPermanente;
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.codigo).toBe('ID_LOCAL_INVALIDO');
    expect(erro.message).toMatch(/ainda não foi enviado ao servidor/i);
    expect(classificarErroOutbox(erro)).toBe('permanente');
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
    expect(mockSupabase.from).not.toHaveBeenCalled();
  }

  it('morte', async () => {
    const p = {
      farm_id: 'f',
      input: { lot_id: ID_LOCAL, quantity: 1, death_date: '2026-11-10', cause: 'doenca' },
      registered_by: 'u',
      registered_by_name: 'n',
    };
    await recusa(executor('morte').executar(p, item('morte', p), { tentativa: 1 }));
  });

  it('abastecimento', async () => {
    const p = { lot_id: ID_LOCAL, amount_delivered_kg: 1, delivery_date: '2026-11-17', cocho_quality: 'good', cocho_bags_added: 1 };
    await recusa(executorAbastecimento.executar(p, item('abastecimento', p), { tentativa: 1 }));
  });

  it('transferência (lote de origem e lote de destino)', async () => {
    const base = {
      id: 't1',
      pasture_origem_id: 'a',
      pasture_origem_nome: 'A',
      farm_id: 'f',
      tipo: 'parcial',
      quantidade_total: 1,
      destinos: [{ pasture_destino_id: 'b', pasture_destino_nome: 'B', quantidade: 1, pasto_vazio: false }],
      usuario_id: 'u',
      usuario_nome: 'n',
      status: 'pendente',
      created_at: '2026-11-17T10:00:00.000Z',
    };
    const p = { ...base, lote_origem_id: ID_LOCAL } as never;
    await recusa(executorTransferencia.executar(p, item('transferencia', p), { tentativa: 1 }));
    const q = {
      ...base,
      lote_origem_id: UUID,
      destinos: [{ ...base.destinos[0], lote_destino_id: ID_LOCAL }],
    } as never;
    await recusa(executorTransferencia.executar(q, item('transferencia', q), { tentativa: 1 }));
  });

  it('lote_editar e lote_excluir', async () => {
    const e = { lote_id: ID_LOCAL, campos: { name: 'x' } };
    await recusa(executor('lote_editar').executar(e, item('lote_editar', e), { tentativa: 1 }));
    const x = { lote_id: ID_LOCAL, motivo: null, zerar_animais: false };
    await recusa(executor('lote_excluir').executar(x, item('lote_excluir', x), { tentativa: 1 }));
  });
});

describe('motivoAmigavel para uuid/data inválidos', () => {
  it('22P02 vira mensagem em pt-BR, sem SQL cru', () => {
    const msg = motivoAmigavel({ code: '22P02', message: 'invalid input syntax for type uuid: "nascimento-x"' });
    expect(msg).toMatch(/identificador/i);
    expect(msg).not.toMatch(/invalid input syntax/);
  });
  it('22007 vira mensagem em pt-BR', () => {
    const msg = motivoAmigavel({ code: '22007', message: 'invalid input syntax for type date: "x"' });
    expect(msg).toMatch(/data/i);
    expect(msg).not.toMatch(/invalid input syntax/);
  });
});
