import { describe, expect, it, vi } from 'vitest';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { criarClienteSupabase } from '../supabase/clienteSupabase.ts';
import { criarServidorDoCampoSupabase } from './servidorDoCampoSupabase.ts';

const CONSULTOR: UsuarioParaAutorizar = {
  id: 'consultor',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: ['consultor'],
};

const DA_FAZENDA: UsuarioParaAutorizar = {
  id: 'fazenda',
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: I.fazenda, perfil: 'capataz', retiros: [], excecoes: {} }],
  equipeMaxima: [],
};

const CONSULTOR_PACOTE = {
  roteiro: { tipo: 'roteiro_visita' as const, tiposDeResposta: ['ok'], secoes: [] },
  agenda: [
    {
      id: '00000000-0000-4000-8000-000000000001',
      dia: '2026-12-09',
      hora: '08:00',
      objetivo: 'Visita',
      situacao: 'agendada' as const,
    },
  ],
  acoes: [],
};

function clienteCom(respostas: Record<string, unknown>) {
  const cliente = criarClienteSupabase({ url: 'http://127.0.0.1:54321', chavePublica: 'chave-de-teste' });
  vi.spyOn(cliente, 'rpc').mockImplementation((nome) => Promise.resolve(respostaDe(respostas[nome])));
  return cliente;
}

function respostaDe(valor: unknown) {
  return valor instanceof Error
    ? { data: null, error: { message: valor.message }, status: 500 }
    : { data: valor ?? null, error: null, status: 200 };
}

describe('E1.2 · pacote do consultor no adaptador do campo', () => {
  it('valida o pacote e só chama o RPC da Máxima quando o perfil é da Máxima', async () => {
    const cliente = clienteCom({
      pacote_do_campo: pacoteDoCampoDeTeste({ versoes: {} }),
      pacote_do_consultor: CONSULTOR_PACOTE,
    });
    const pacote = await criarServidorDoCampoSupabase(
      cliente,
      () => 'ap',
      () => 'segredo',
    ).lerPacote(I.fazenda, CONSULTOR);
    expect(pacote.ok).toBe(true);
    expect(pacote.ok ? pacote.valor.consultor : null).toEqual(CONSULTOR_PACOTE);
    expect(cliente.rpc).toHaveBeenCalledTimes(2);
  });

  it('não chama o pacote do consultor para quem é da fazenda', async () => {
    const cliente = clienteCom({ pacote_do_campo: pacoteDoCampoDeTeste({ versoes: {} }) });
    const pacote = await criarServidorDoCampoSupabase(
      cliente,
      () => 'ap',
      () => 'segredo',
    ).lerPacote(I.fazenda, DA_FAZENDA);
    expect(pacote.ok).toBe(true);
    expect(cliente.rpc).toHaveBeenCalledTimes(1);
  });

  it('falha quando o pacote do consultor vem malformado, sem devolver dado quebrado', async () => {
    const cliente = clienteCom({
      pacote_do_campo: pacoteDoCampoDeTeste({ versoes: {} }),
      pacote_do_consultor: { agenda: 'x' },
    });
    const pacote = await criarServidorDoCampoSupabase(
      cliente,
      () => 'ap',
      () => 'segredo',
    ).lerPacote(I.fazenda, CONSULTOR);
    expect(pacote).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
  });

  it('falha quando o RPC do consultor falha, para a faixa avisar', async () => {
    const cliente = clienteCom({
      pacote_do_campo: pacoteDoCampoDeTeste({ versoes: {} }),
      pacote_do_consultor: new Error('sem rede'),
    });
    const pacote = await criarServidorDoCampoSupabase(
      cliente,
      () => 'ap',
      () => 'segredo',
    ).lerPacote(I.fazenda, CONSULTOR);
    expect(pacote.ok).toBe(false);
  });
});
