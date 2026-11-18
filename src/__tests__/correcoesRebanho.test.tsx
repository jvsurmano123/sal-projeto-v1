/**
 * Correções da revisão geral — rebanho, lotes, pastos, mortes e nascimentos
 * (docs/correcoes-revisao-geral/CONTRATO.md, seções 1, 2 e 4).
 *
 * Cobre a parte do front: lote ativo do pasto, tradução do erro 23505,
 * suplemento "Nenhum" → null, update de lote sem animal_count, chave de
 * idempotência reaproveitada em mortes e nascimentos, importação KML e datas locais.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
import {
  loteAtivoDoPasto,
  mapaLoteAtivoPorPasto,
  mensagemErroLote,
  ehErroPastoOcupado,
  MENSAGEM_PASTO_OCUPADO,
} from '@/entities/lots/loteDoPasto';
import { idOuNulo, lerPeso, loteAtivoComMesmoNome, validarNovoLote } from '@/entities/lots/campos';
import { herdService, sanitizarUpdateDeLote } from '@/features/herd/services/herdService';
import { birthService } from '@/features/herd/services/birthService';
import { montarInsertDeLote, montarUpdateDeLote, formularioVazio } from '@/features/herd/utils/formularioLote';
import { diaLocal, diaLocalDe, lerDiaLocal } from '@/features/herd/utils/dataLocal';
import { ehErroDeRede } from '@/features/herd/utils/erroDeRede';
import { filtrarLotes } from '@/features/herd/hooks/useLotFilters';
import { validarLinhasEmMassa, type BulkLotRow } from '@/features/herd/utils/linhasEmMassa';
import { LotForm } from '@/features/herd/components/LotForm';
import { mortalityService } from '@/features/mortality/services/mortalityService';
import { pastureService, ExclusaoPastoRecusadaError, nomesDosPastos } from '@/features/pastures/services/pastureService';
import {
  parseKmlToPastures,
  prefixoDoNomeDoPasto,
  separarPastosDuplicados,
  validarAnel,
  normalizarNomePasto,
} from '@/utils/pastureGeo';
import type { DeathInput, Lot, Pasture } from '@/types';

// A outbox (núcleo) é simulada em memória; os executores reais fazem o envio.
vi.mock('@/lib/outbox', () => import('./outbox/outboxFalsa'));
import {
  enfileirar,
  enviarPeloExecutor,
  itensDaOutbox,
  itensDoTipo,
  limparOutboxFalsa,
  descartar,
} from './outbox/outboxFalsa';
import { ErroOutboxCheia, ErroPermanente, ErroSemSessao } from '@/lib/outbox/erros';
import type { PayloadLoteCriar, PayloadLoteEditar, PayloadMorte, PayloadNascimento } from '@/lib/outbox/executores/rebanho';

vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
import { toast } from 'sonner';

const QUEUE_KEY = 'hermes_offline_queue';

function definirOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

function lote(parcial: Partial<Lot>): Lot {
  return {
    id: parcial.id ?? 'lote',
    farm_id: 'fazenda-1',
    name: parcial.name ?? 'Lote',
    pasture_id: parcial.pasture_id === undefined ? 'pasto-1' : parcial.pasture_id,
    supplement_id: null,
    animal_count: parcial.animal_count ?? 0,
    ...parcial,
  };
}

/** `supabase.from('lots')` com update(...).eq(...).select(...), insert e upsert espiáveis. */
function mockTabelaLots(erro: unknown = null, contagemAtual = 50) {
  const select = vi.fn().mockResolvedValue({ data: erro ? null : [{ id: 'lote' }], error: erro });
  const eq = vi.fn(() => ({ select }));
  const update = vi.fn(() => ({ eq }));
  const insert = vi.fn().mockResolvedValue({ error: erro });
  const upsert = vi.fn().mockResolvedValue({ error: erro });
  // leitura da contagem atual antes do ajuste: select('animal_count').eq('id', x).maybeSingle()
  const maybeSingle = vi.fn().mockResolvedValue({ data: { animal_count: contagemAtual }, error: null });
  const selectLeitura = vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) }));
  mockSupabase.from.mockReturnValue({ update, insert, upsert, select: selectLeitura });
  return { update, eq, insert, upsert };
}

beforeEach(() => {
  resetIdbStore();
  localStorage.clear();
  limparOutboxFalsa();
  definirOnline(true);
});

afterEach(() => {
  definirOnline(true);
});

// ─── Lote ativo do pasto ─────────────────────────────────────────────────────

describe('loteAtivoDoPasto', () => {
  const arquivado = lote({ id: 'a', name: 'A arquivado', pasture_id: 'p1', arquivado_em: '2026-11-01T00:00:00Z', animal_count: 0 });
  const ativo = lote({ id: 'z', name: 'Z ativo', pasture_id: 'p1', animal_count: 40 });
  const outroPasto = lote({ id: 'b', name: 'B', pasture_id: 'p2', animal_count: 10 });

  it('ignora lotes arquivados, mesmo que venham primeiro em ordem alfabética', () => {
    expect(loteAtivoDoPasto([arquivado, ativo, outroPasto], 'p1')?.id).toBe('z');
  });

  it('pasto vazio ou sem id devolve undefined', () => {
    expect(loteAtivoDoPasto([arquivado, outroPasto], 'p1')).toBeUndefined();
    expect(loteAtivoDoPasto([ativo], null)).toBeUndefined();
    expect(loteAtivoDoPasto(null, 'p1')).toBeUndefined();
  });

  it('dado antigo com dois ativos: fica o que tem animais, não o primeiro por nome', () => {
    const vazio = lote({ id: 'aa', name: 'AA vazio', pasture_id: 'p1', animal_count: 0 });
    expect(loteAtivoDoPasto([vazio, ativo], 'p1')?.id).toBe('z');
  });

  it('mapaLoteAtivoPorPasto indexa um lote ativo por pasto', () => {
    const mapa = mapaLoteAtivoPorPasto([arquivado, ativo, outroPasto, lote({ id: 'sem', pasture_id: null })]);
    expect(mapa.get('p1')?.id).toBe('z');
    expect(mapa.get('p2')?.id).toBe('b');
    expect(mapa.size).toBe(2);
  });
});

describe('mensagemErroLote', () => {
  it('traduz o 23505 do índice lots_um_ativo_por_pasto', () => {
    const erro = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "lots_um_ativo_por_pasto"',
    };
    expect(ehErroPastoOcupado(erro)).toBe(true);
    expect(mensagemErroLote(erro)).toBe('Este pasto já tem um lote ativo. Transfira ou arquive o lote atual antes.');
    expect(MENSAGEM_PASTO_OCUPADO).toBe('Este pasto já tem um lote ativo. Transfira ou arquive o lote atual antes.');
  });

  it('reconhece o índice pelo details e o 23505 sem nome de constraint', () => {
    expect(mensagemErroLote({ code: 'XX', message: 'x', details: 'Key (pasture_id) ... lots_um_ativo_por_pasto' })).toBe(MENSAGEM_PASTO_OCUPADO);
    expect(mensagemErroLote({ code: '23505', message: 'duplicate key' })).toBe(MENSAGEM_PASTO_OCUPADO);
  });

  it('23505 da chave primária não vira "pasto ocupado"', () => {
    const erro = { code: '23505', message: 'duplicate key value violates unique constraint "lots_pkey"' };
    expect(ehErroPastoOcupado(erro)).toBe(false);
    expect(mensagemErroLote(erro)).toBe(erro.message);
  });

  it('PASTO_OCUPADO de RPC usa a mensagem do banco; outros erros mantêm a mensagem', () => {
    expect(mensagemErroLote({ code: 'PASTO_OCUPADO', message: 'O pasto S 15 já tem o lote Recria.' })).toBe('O pasto S 15 já tem o lote Recria.');
    expect(mensagemErroLote(new Error('Falhou'))).toBe('Falhou');
    expect(mensagemErroLote(null, 'Padrão')).toBe('Padrão');
  });
});

// ─── Campos do lote ──────────────────────────────────────────────────────────

describe('campos do lote', () => {
  it("suplemento 'none' (opção Nenhum) e vazio viram null", () => {
    expect(idOuNulo('none')).toBeNull();
    expect(idOuNulo('')).toBeNull();
    expect(idOuNulo(undefined)).toBeNull();
    expect(idOuNulo('uuid-1')).toBe('uuid-1');
  });

  it('peso aceita decimais com vírgula ou ponto', () => {
    expect(lerPeso('320,5')).toBe(320.5);
    expect(lerPeso('320.75')).toBe(320.75);
    expect(lerPeso('')).toBeNull();
    expect(lerPeso('abc')).toBeNull();
    expect(lerPeso('-3')).toBeNull();
  });

  it('categoria, sexo, peso e pasto são obrigatórios na criação', () => {
    const base = { name: 'Lote 1', pasture_id: 'p1', animal_category: 'vaca', animal_sex: 'femea', average_weight_kg: 400 };
    expect(validarNovoLote(base)).toBeNull();
    expect(validarNovoLote({ ...base, name: '   ' })).toMatch(/nome/);
    expect(validarNovoLote({ ...base, pasture_id: '' })).toMatch(/pasto/);
    expect(validarNovoLote({ ...base, animal_category: '' })).toMatch(/categoria/);
    expect(validarNovoLote({ ...base, animal_sex: '' })).toMatch(/sexo/);
    expect(validarNovoLote({ ...base, average_weight_kg: null })).toMatch(/peso/);
  });

  it('nome repetido compara sem acento/caixa/espaços e ignora arquivados e o próprio lote', () => {
    const lotes = [
      lote({ id: '1', name: 'Recria São José' }),
      lote({ id: '2', name: 'Velho', arquivado_em: '2026-01-01T00:00:00Z' }),
    ];
    expect(loteAtivoComMesmoNome(lotes, '  recria  sao jose ')?.id).toBe('1');
    expect(loteAtivoComMesmoNome(lotes, 'Recria São José', '1')).toBeUndefined();
    expect(loteAtivoComMesmoNome(lotes, 'velho')).toBeUndefined();
  });
});

describe('formulário de lote', () => {
  const form = {
    ...formularioVazio(),
    name: '  Lote 7 ',
    animalCount: 55,
    pastureId: 'p1',
    supplementId: 'none',
    animalCategory: '',
    animalSex: 'macho',
    averageWeight: '310,5',
  };

  it('update comum não leva animal_count, manda null para limpar e none → null', () => {
    const dados = montarUpdateDeLote(form);
    expect(dados).not.toHaveProperty('animal_count');
    expect(dados).toMatchObject({
      name: 'Lote 7',
      supplement_id: null,
      animal_category: null,
      animal_sex: 'macho',
      average_weight_kg: 310.5,
      pasture_id: 'p1',
    });
  });

  it('insert de lote novo leva a quantidade inicial', () => {
    expect(montarInsertDeLote(form)).toMatchObject({ animal_count: 55, supplement_id: null });
  });

  it('sanitizarUpdateDeLote tira animal_count mesmo se alguém mandar', () => {
    const limpo = sanitizarUpdateDeLote({ name: 'X', animal_count: 9, supplement_id: 'none', pastures: {}, average_weight_kg: undefined });
    expect(limpo).toEqual({ name: 'X', supplement_id: null });
  });
});

describe('herdService.update / create', () => {
  it('update vai para a outbox sem animal_count e o envio não manda animal_count ao banco', async () => {
    const { update, eq } = mockTabelaLots();

    await herdService.update('fazenda-1', 'lote-1', {
      name: 'Novo nome',
      supplement_id: 'none',
      // simula chamada antiga que ainda mandasse a quantidade
      ...({ animal_count: 99 } as object),
    });

    const [item] = itensDoTipo<PayloadLoteEditar>('lote_editar');
    expect(item.payload.campos).not.toHaveProperty('animal_count');
    expect(mockSupabase.from).not.toHaveBeenCalled();

    await enviarPeloExecutor(item);
    expect(update).toHaveBeenCalledTimes(1);
    const enviado = (update.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(enviado).not.toHaveProperty('animal_count');
    expect(enviado.supplement_id).toBeNull();
    expect(eq).toHaveBeenCalledWith('id', 'lote-1');
  });

  it('update com ajuste grava quantidade_base no payload', async () => {
    await herdService.update('fazenda-1', 'lote-1', { name: 'X' }, {
      ajuste: { nova_quantidade: 40, motivo: 'contagem', quantidade_base: 45 },
    });
    const [ajuste] = itensDoTipo<Record<string, unknown>>('lote_ajustar_quantidade');
    expect(ajuste.payload).toMatchObject({ nova_quantidade: 40, motivo: 'contagem', quantidade_base: 45 });
    // Issue #44: a edição de campos não carrega mais o ajuste
    const [item] = itensDoTipo<PayloadLoteEditar>('lote_editar');
    expect(item.payload.ajuste_quantidade).toBeUndefined();
  });

  it("create com suplemento 'none' grava supplement_id null, com insert idempotente pelo id do cliente", async () => {
    const { upsert } = mockTabelaLots();

    const { id } = await herdService.create('fazenda-1', {
      name: ' Lote A ',
      animal_count: 10,
      pasture_id: 'p1',
      supplement_id: 'none',
      animal_category: 'vaca',
      animal_sex: 'femea',
      average_weight_kg: 380.5,
    });

    const [item] = itensDoTipo<PayloadLoteCriar>('lote_criar');
    expect(item.id).toBe(id);
    await enviarPeloExecutor(item);
    const enviado = (upsert.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(enviado).toMatchObject({ id, name: 'Lote A', supplement_id: null, animal_count: 10, average_weight_kg: 380.5 });
    expect((upsert.mock.calls[0] as unknown[])[1]).toEqual({ onConflict: 'id', ignoreDuplicates: true });
  });

  it('offline: update vai para a outbox como lote_editar, sem animal_count', async () => {
    definirOnline(false);
    const r = await herdService.update('fazenda-1', 'lote-1', { name: 'Offline' });

    expect(r).toEqual({ id: 'lote-1', offline: true });
    const [item] = itensDoTipo<PayloadLoteEditar>('lote_editar');
    expect(item.payload).toEqual({ lote_id: 'lote-1', farm_id: 'fazenda-1', campos: { name: 'Offline' }, nome: undefined });
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it('offline: editar lote criado offline não perde a quantidade inicial (criação e edição são itens separados)', async () => {
    definirOnline(false);
    const { id } = await herdService.create('fazenda-1', {
      name: 'Novo', animal_count: 12, pasture_id: 'p1', supplement_id: null,
      animal_category: 'vaca', animal_sex: 'femea', average_weight_kg: 300,
    });
    await herdService.update('fazenda-1', id, { name: 'Renomeado' });

    expect(itensDaOutbox.map((i) => i.tipo)).toEqual(['lote_criar', 'lote_editar']);
    expect(itensDoTipo<PayloadLoteCriar>('lote_criar')[0].payload.lote).toMatchObject({ id, animal_count: 12 });
    const edicao = itensDoTipo<PayloadLoteEditar>('lote_editar')[0].payload;
    expect(edicao).toMatchObject({ lote_id: id, campos: { name: 'Renomeado' } });
    expect(edicao.campos).not.toHaveProperty('animal_count');
  });

  it('envio de lote criado offline: reenviar não regrava a contagem (ON CONFLICT DO NOTHING)', async () => {
    definirOnline(false);
    await herdService.create('fazenda-1', { name: 'Novo', animal_count: 12, pasture_id: 'p1', supplement_id: null });
    definirOnline(true);
    const { upsert, update } = mockTabelaLots();

    const [item] = itensDoTipo('lote_criar');
    await enviarPeloExecutor(item);
    await enviarPeloExecutor(item);

    expect(update).not.toHaveBeenCalled();
    expect(upsert).toHaveBeenCalledTimes(2);
    for (const chamada of upsert.mock.calls as unknown[][]) {
      expect(chamada[1]).toEqual({ onConflict: 'id', ignoreDuplicates: true });
    }
  });

  it('envio: lote criado offline em pasto já ocupado (23505) é recusa permanente com a orientação', async () => {
    definirOnline(false);
    await herdService.create('fazenda-1', {
      name: 'Novo', animal_count: 12, pasture_id: 'p1', supplement_id: null,
    });
    definirOnline(true);
    mockTabelaLots({ code: '23505', message: 'duplicate key value violates unique constraint "lots_um_ativo_por_pasto"' });

    const erro = await enviarPeloExecutor(itensDoTipo('lote_criar')[0]).catch((e) => e);

    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe(MENSAGEM_PASTO_OCUPADO);
    // Sem toast duplicado: a recusa aparece em Pendências com problema
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('outbox cheia: o erro chega a quem chamou (nada é salvo em silêncio)', async () => {
    vi.mocked(enfileirar).mockRejectedValueOnce(new ErroOutboxCheia(5000));
    await expect(herdService.update('fazenda-1', 'lote-1', { name: 'X' })).rejects.toBeInstanceOf(ErroOutboxCheia);
  });
});

describe('LotForm (edição)', () => {
  const pastures = [{ id: 'p1', name: 'S 15', retiro_id: 'r1' } as Pasture];
  const editado = lote({ id: 'lote-1', name: 'Recria', pasture_id: 'p1', animal_count: 50, animal_category: 'vaca', animal_sex: 'femea', average_weight_kg: 300 });

  it('salvar sem mexer na quantidade faz update sem animal_count e não chama o ajuste', async () => {
    const { update } = mockTabelaLots();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <LotForm isOpen onClose={vi.fn()} editingLot={editado} pastures={pastures} supplements={[]} breeds={[]}
        lots={[editado]} farmId="fazenda-1" onSave={onSave} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /atualizar dados/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const [item] = itensDoTipo<PayloadLoteEditar>('lote_editar');
    expect(item.payload.ajuste_quantidade).toBeUndefined();

    await enviarPeloExecutor(item);
    const enviado = (update.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(enviado).not.toHaveProperty('animal_count');
    expect(enviado.supplement_id).toBeNull();
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('AJUSTE_NAO_SALVO (2º enfileirar falhou): mostra a mensagem, atualiza a lista e fecha o modal, sem duplicar a edição', async () => {
    mockTabelaLots();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    vi.mocked(enfileirar)
      .mockResolvedValueOnce({ id: 'ed-1' } as never)
      .mockRejectedValueOnce(new Error('sem espaço'));

    render(
      <LotForm isOpen onClose={onClose} editingLot={editado} pastures={pastures} supplements={[]} breeds={[]}
        lots={[editado]} farmId="fazenda-1" onSave={onSave} />,
    );
    fireEvent.change(screen.getByDisplayValue('50'), { target: { value: '47' } });
    fireEvent.change(screen.getByLabelText('Motivo do ajuste'), { target: { value: 'contagem' } });
    fireEvent.click(screen.getByRole('button', { name: /atualizar dados/i }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.error).toHaveBeenCalledWith(
      'Alteração salva, mas a quantidade não',
      expect.objectContaining({ description: expect.stringMatching(/alteração do lote foi salva/i) }),
    );
    expect(onSave).toHaveBeenCalled();
    expect(enfileirar).toHaveBeenCalledTimes(2);
  });

  it('mudar a quantidade pede motivo e usa ajustar_quantidade_lote com o saldo absoluto', async () => {
    const { update } = mockTabelaLots();
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'QUANTIDADE_AJUSTADA', message: 'Quantidade ajustada.' }, error: null });
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <LotForm isOpen onClose={vi.fn()} editingLot={editado} pastures={pastures} supplements={[]} breeds={[]}
        lots={[editado]} farmId="fazenda-1" onSave={onSave} />,
    );
    fireEvent.change(screen.getByDisplayValue('50'), { target: { value: '47' } });
    fireEvent.click(screen.getByRole('button', { name: /atualizar dados/i }));
    // Sem motivo, não salva
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Informe o motivo do ajuste da quantidade.'));
    expect(enfileirar).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Motivo do ajuste'), { target: { value: 'contagem' } });
    fireEvent.click(screen.getByRole('button', { name: /atualizar dados/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    // Issue #44: dois itens — edição só de campos e ajuste dependente dela
    const [item] = itensDoTipo<PayloadLoteEditar>('lote_editar');
    expect(item.payload.ajuste_quantidade).toBeUndefined();
    expect(item.payload.campos).not.toHaveProperty('animal_count');
    const [ajuste] = itensDoTipo<Record<string, unknown>>('lote_ajustar_quantidade');
    expect(ajuste.payload).toMatchObject({ lote_id: 'lote-1', nova_quantidade: 47, motivo: 'contagem', quantidade_base: 50 });
    expect(ajuste.dependeDe).toEqual([item.id]);

    await enviarPeloExecutor(item);
    await enviarPeloExecutor(ajuste);
    expect((update.mock.calls[0] as unknown[])[0]).not.toHaveProperty('animal_count');
    expect(mockSupabase.rpc).toHaveBeenCalledWith('ajustar_quantidade_lote', {
      p_lot_id: 'lote-1', p_nova_quantidade: 47, p_motivo: 'contagem',
      p_quantidade_base: 50, p_idempotency_key: ajuste.id,
    });
  });
});

describe('cadastro em massa', () => {
  const linha = (p: Partial<BulkLotRow>): BulkLotRow => ({
    name: 'L', animal_count: 10, pasture_id: 'p1', supplement_id: '', animal_category: 'vaca', animal_sex: 'femea', average_weight: '300', ...p,
  });

  it('exige categoria, sexo e peso e recusa pasto ocupado ou repetido', () => {
    const ocupados = new Map([['p9', { name: 'Já aqui' }]]);
    expect(validarLinhasEmMassa([linha({})], ocupados)).toBeNull();
    expect(validarLinhasEmMassa([linha({ animal_sex: '' })], ocupados)).toMatch(/Linha 1: .*sexo/);
    expect(validarLinhasEmMassa([linha({ average_weight: '' })], ocupados)).toMatch(/peso/);
    expect(validarLinhasEmMassa([linha({ pasture_id: 'p9' })], ocupados)).toMatch(/Já aqui/);
    expect(validarLinhasEmMassa([linha({}), linha({ name: 'M' })], ocupados)).toMatch(/Linha 2: .*linha 1/);
  });
});

// ─── Mortes: idempotency_key reaproveitada ───────────────────────────────────

describe('mortes', () => {
  const input: DeathInput = { lot_id: 'lot-1', quantity: 2, death_date: '2026-11-17', cause: 'doenca', idempotency_key: 'chave-morte-1' };

  it('salva na outbox com a chave do formulário como id e o envio usa a mesma chave', async () => {
    const r = await mortalityService.registerDeath('fazenda-1', input, 'u1', 'Usuário');
    expect(r).toMatchObject({ success: true, code: 'MORTE_SALVA', offline: false });
    expect(mockSupabase.rpc).not.toHaveBeenCalled();

    const [item] = itensDoTipo<PayloadMorte>('morte');
    expect(item.id).toBe('chave-morte-1');
    expect(item.payload.input.idempotency_key).toBe('chave-morte-1');

    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'MORTE_REGISTRADA', message: 'ok' }, error: null });
    await enviarPeloExecutor(item);
    expect(mockSupabase.rpc).toHaveBeenCalledWith('registrar_morte', expect.objectContaining({ p_idempotency_key: 'chave-morte-1' }));
  });

  it('nova tentativa com a mesma chave não duplica e o reenvio (IDEMPOTENT) é sucesso', async () => {
    definirOnline(false);
    const r = await mortalityService.registerDeath('fazenda-1', input, 'u1', 'Usuário');
    expect(r).toMatchObject({ success: true, offline: true });
    await mortalityService.registerDeath('fazenda-1', input, 'u1', 'Usuário');
    expect(itensDoTipo('morte')).toHaveLength(1);

    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'IDEMPOTENT', message: 'já processado' }, error: null });
    await expect(enviarPeloExecutor(itensDoTipo('morte')[0])).resolves.toBeUndefined();
  });

  it('recusa do banco no envio é permanente, sem prefixo [RECUSADO] e sem toast duplicado', async () => {
    await mortalityService.registerDeath('fazenda-1', input, 'u1', 'Usuário');
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'LOT_NOT_FOUND', message: 'Lote nao encontrado nesta fazenda' }, error: null });
    const erro = await enviarPeloExecutor(itensDoTipo('morte')[0]).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe('Lote nao encontrado nesta fazenda');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('outbox cheia: o erro chega a quem chamou', async () => {
    vi.mocked(enfileirar).mockRejectedValueOnce(new ErroOutboxCheia(5000));
    await expect(mortalityService.registerDeath('fazenda-1', input, 'u1', 'Usuário')).rejects.toThrow(/aguardando envio/);
  });
});

// ─── Nascimentos: RPC + idempotency_key reaproveitada ────────────────────────

describe('nascimentos', () => {
  const perfil = { id: 'u1', full_name: 'Usuário' };
  const input = {
    pasture_id: 'p1',
    birth_date: '2026-11-17',
    details: [{ breed_id: 'b1', sex: 'macho' as const, quantity: 3 }],
    idempotency_key: 'chave-nasc-1',
  };

  it('salva na outbox com a chave do formulário e o envio chama a RPC com ela', async () => {
    const r = await birthService.register('fazenda-1', perfil, input, { lotePrevistoId: 'lot-9', pastoNome: 'S 15' });

    expect(r).toEqual({ id: 'chave-nasc-1', offline: false });
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
    const [item] = itensDoTipo<PayloadNascimento>('nascimento');
    expect(item.id).toBe('chave-nasc-1');
    expect(item.payload).toMatchObject({ lote_previsto_id: 'lot-9', pasto_nome: 'S 15' });

    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'NASCIMENTO_REGISTRADO', message: 'ok', birth_id: 'birth-9', lot_id: 'lot-9' }, error: null });
    await enviarPeloExecutor(item);
    expect(mockSupabase.rpc).toHaveBeenCalledWith('registrar_nascimento', {
      p_idempotency_key: 'chave-nasc-1',
      p_farm_id: 'fazenda-1',
      p_pasture_id: 'p1',
      p_birth_date: '2026-11-17',
      p_details: [{ breed_id: 'b1', sex: 'macho', quantity: 3 }],
      p_notes: null,
    });
    // Nada de update direto em lots
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it('reenvio com a mesma chave volta IDEMPOTENT e conta como sucesso', async () => {
    definirOnline(false);
    const r = await birthService.register('fazenda-1', perfil, input);
    expect(r.offline).toBe(true);
    await birthService.register('fazenda-1', perfil, input);
    expect(itensDoTipo('nascimento')).toHaveLength(1);

    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'IDEMPOTENT', message: 'já processado' }, error: null });
    await expect(enviarPeloExecutor(itensDoTipo('nascimento')[0])).resolves.toBeUndefined();
    expect(mockSupabase.rpc).toHaveBeenLastCalledWith('registrar_nascimento', expect.objectContaining({ p_idempotency_key: 'chave-nasc-1' }));
  });

  it('envio: recusa é permanente com a mensagem do banco (sem toast); NAO_AUTENTICADO espera a sessão', async () => {
    await birthService.register('fazenda-1', perfil, input);
    const [item] = itensDoTipo('nascimento');

    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'NAO_AUTENTICADO', message: 'Sessão expirada' }, error: null });
    await expect(enviarPeloExecutor(item)).rejects.toBeInstanceOf(ErroSemSessao);

    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'DADOS_INVALIDOS', message: 'Pasto não encontrado.' }, error: null });
    const erro = await enviarPeloExecutor(item).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe('Pasto não encontrado.');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('reverter nascimento ainda pendente só tira da outbox', async () => {
    definirOnline(false);
    const { id } = await birthService.register('fazenda-1', perfil, input);

    const r = await birthService.revert('fazenda-1', id);

    expect(r).toEqual({ offline: true, cancelado: true });
    expect(descartar).toHaveBeenCalledWith('chave-nasc-1');
    expect(itensDaOutbox).toHaveLength(0);
  });

  it('reverter offline um nascimento que não está no banco local recusa e não enfileira', async () => {
    definirOnline(false);
    await expect(birthService.revert('fazenda-1', 'birth-1')).rejects.toThrow(
      'Precisa de conexão para reverter um nascimento que não está neste aparelho',
    );
    expect(itensDoTipo('nascimento_reverter')).toHaveLength(0);
  });

  it('reverter online usa reverter_nascimento e repassa a recusa', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'QUANTIDADE_INSUFICIENTE', message: 'O lote não tem animais suficientes.' }, error: null });
    await expect(birthService.revert('fazenda-1', 'birth-1')).rejects.toThrow('O lote não tem animais suficientes.');
    expect(mockSupabase.rpc).toHaveBeenCalledWith('reverter_nascimento', { p_birth_id: 'birth-1' });
  });
});

// ─── Pastos ──────────────────────────────────────────────────────────────────

describe('pastureService.excluirPastures', () => {
  it('usa a RPC e devolve a mensagem', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'PASTOS_EXCLUIDOS', message: '2 pastos excluídos.' }, error: null });
    await expect(pastureService.excluirPastures(['p1', 'p2'])).resolves.toEqual({ code: 'PASTOS_EXCLUIDOS', message: '2 pastos excluídos.' });
    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_pastures', { p_pasture_ids: ['p1', 'p2'] });
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it('PASTO_COM_ANIMAIS traz os nomes dos pastos', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'PASTO_COM_ANIMAIS', message: 'Há pastos com animais.', pastos_com_animais: ['S 15', 'S 16'] },
      error: null,
    });
    const promessa = pastureService.excluirPastures(['p1']);
    await expect(promessa).rejects.toBeInstanceOf(ExclusaoPastoRecusadaError);
    await expect(promessa).rejects.toMatchObject({ code: 'PASTO_COM_ANIMAIS', pastosComAnimais: ['S 15', 'S 16'] });
  });

  it('nomesDosPastos aceita lista de textos ou de objetos', () => {
    expect(nomesDosPastos([{ nome: 'A' }, { name: 'B' }, 'C', 3])).toEqual(['A', 'B', 'C']);
    expect(nomesDosPastos(null)).toEqual([]);
  });
});

// ─── Importação KML ──────────────────────────────────────────────────────────

describe('importação KML', () => {
  it('prefixo do nome aceita acentos', () => {
    expect(prefixoDoNomeDoPasto('São José 12')).toBe('São José');
    expect(prefixoDoNomeDoPasto('Água Limpa-3')).toBe('Água Limpa');
    expect(prefixoDoNomeDoPasto('Maçã')).toBe('Maçã');
    expect(prefixoDoNomeDoPasto('15')).toBe('Geral');
  });

  it('pula pastos que já existem no retiro (nome normalizado) e repetidos no arquivo', () => {
    const existentes = [{ name: 'São José 1', retiro_id: 'r1' }];
    const pendentes = [
      { tempId: 'a', name: 'sao jose  1', retiro_id: 'r1' },
      { tempId: 'b', name: 'São José 1', retiro_id: 'r2' },
      { tempId: 'c', name: 'S 2', retiro_id: 'r1' },
      { tempId: 'd', name: 's 2', retiro_id: 'r1' },
    ];
    const { novos, ignorados } = separarPastosDuplicados(pendentes, existentes);
    expect(novos.map((p) => p.tempId)).toEqual(['b', 'c']);
    expect(ignorados.map((p) => p.tempId)).toEqual(['a', 'd']);
    expect(normalizarNomePasto(' Água  Limpa ')).toBe('agua limpa');
  });

  it('valida o anel: fecha anel aberto e recusa anel com menos de 4 pontos', () => {
    expect(validarAnel([[0, 0], [1, 0], [1, 1]])).toEqual([[0, 0], [1, 0], [1, 1], [0, 0]]);
    expect(validarAnel([[0, 0], [1, 0], [0, 0]])).toBeNull();
    expect(validarAnel([[0, 0], [1, 0], [1, 1], [0, 0]])).toHaveLength(4);
  });

  it('parseKmlToPastures descarta polígono degenerado', () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document>
  <Placemark><name>Ruim</name><Polygon><outerBoundaryIs><LinearRing>
    <coordinates>-47.1,-22.1,0 -47.2,-22.2,0 -47.1,-22.1,0</coordinates>
  </LinearRing></outerBoundaryIs></Polygon></Placemark>
  <Placemark><name>Bom</name><Polygon><outerBoundaryIs><LinearRing>
    <coordinates>-47.1,-22.1,0 -47.2,-22.2,0 -47.3,-22.1,0</coordinates>
  </LinearRing></outerBoundaryIs></Polygon></Placemark>
</Document></kml>`;
    const resultado = parseKmlToPastures(new DOMParser().parseFromString(kml, 'text/xml'));
    expect(resultado.map((p) => p.name)).toEqual(['Bom']);
    expect(resultado[0].geometry.geometry.coordinates[0]).toHaveLength(4);
  });
});

// ─── Datas locais e filtros ──────────────────────────────────────────────────

describe('datas locais', () => {
  it('diaLocal usa o fuso do aparelho (23h30 continua no mesmo dia)', () => {
    expect(diaLocal(new Date(2026, 10, 17, 23, 30))).toBe('2026-11-17');
  });

  it('lerDiaLocal lê AAAA-MM-DD como meia-noite local', () => {
    const d = lerDiaLocal('2026-11-01')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 10, 1]);
    expect(lerDiaLocal('x')).toBeNull();
  });

  it('diaLocalDe mantém data pura e converte timestamp para o dia local', () => {
    expect(diaLocalDe('2026-11-17')).toBe('2026-11-17');
    const ts = new Date(2026, 10, 17, 22, 0).toISOString();
    expect(diaLocalDe(ts)).toBe('2026-11-17');
  });

  it('filtro de lotes compara dias locais e o retiro pelo pasto', () => {
    const pastos = [{ id: 'p1', retiro_id: 'r1' }, { id: 'p2', retiro_id: 'r2' }] as Pasture[];
    const lotes = [
      lote({ id: '1', pasture_id: 'p1', created_at: new Date(2026, 10, 17, 22, 0).toISOString() }),
      lote({ id: '2', pasture_id: 'p2', created_at: new Date(2026, 10, 16, 10, 0).toISOString() }),
    ];
    expect(filtrarLotes(lotes, pastos, { retiroId: '', inicio: '2026-11-17', fim: '2026-11-17' }).map((l) => l.id)).toEqual(['1']);
    expect(filtrarLotes(lotes, pastos, { retiroId: 'r2', inicio: '', fim: '' }).map((l) => l.id)).toEqual(['2']);
  });
});

describe('ehErroDeRede', () => {
  it('separa falha de conexão de resposta do servidor', () => {
    expect(ehErroDeRede(new TypeError('Failed to fetch'))).toBe(true);
    expect(ehErroDeRede({ message: 'TypeError: Failed to fetch', code: '' })).toBe(true);
    expect(ehErroDeRede({ message: 'permission denied', code: '42501' })).toBe(false);
    expect(ehErroDeRede(new Error('regra'))).toBe(false);
  });
});
