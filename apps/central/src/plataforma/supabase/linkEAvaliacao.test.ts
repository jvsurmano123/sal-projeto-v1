import { describe, expect, it } from 'vitest';
import { eventosParaAvaliarDa } from './fazendaDoDono/avaliacaoDaFazenda.ts';
import { enderecoDoLink, falhaDaRpc, linkGeradoDa, linkRenovadoDa } from './linkDaEntregaSupabase.ts';
import { falhaDoRelatorio, ultimaEntregaDoRelatorio } from './relatorioDaVisitaSupabase.ts';

const URL_DO_SUPABASE = 'https://projeto.supabase.co/';

describe('D-949 · link seguro da entrega', () => {
  it('monta o endereço da função pública com o token, sem barra dobrada', () => {
    expect(enderecoDoLink(URL_DO_SUPABASE, 'a1b2')).toBe(
      'https://projeto.supabase.co/functions/v1/abrir-entrega?token=a1b2',
    );
  });

  it('lê a resposta de gerar_link_da_entrega e recusa resposta incompleta', () => {
    expect(linkGeradoDa({ linkId: 'l1', token: 'abc', venceEm: '2027-01-01T00:00:00Z' }, URL_DO_SUPABASE)).toEqual({
      linkId: 'l1',
      endereco: 'https://projeto.supabase.co/functions/v1/abrir-entrega?token=abc',
      venceEm: '2027-01-01T00:00:00Z',
    });
    expect(linkGeradoDa({ linkId: 'l1', venceEm: '2027-01-01T00:00:00Z' }, URL_DO_SUPABASE)).toBeUndefined();
    expect(linkGeradoDa(null, URL_DO_SUPABASE)).toBeUndefined();
    expect(linkRenovadoDa({ linkId: 'l1', venceEm: '2027-01-01T00:00:00Z' })).toEqual({
      linkId: 'l1',
      venceEm: '2027-01-01T00:00:00Z',
    });
  });

  it('sem permissão, sem sinal e falha do servidor viram códigos distintos', () => {
    expect(falhaDaRpc({ code: '42501' }, 403)).toEqual({ codigo: 'sem_permissao' });
    expect(falhaDaRpc({}, 0)).toEqual({ codigo: 'sem_conexao' });
    expect(falhaDaRpc({ code: 'P0001' }, 400)).toEqual({ codigo: 'falha_no_servidor' });
  });
});

describe('T-105 · relatório da visita entregue', () => {
  it('a última entrega do documento da visita dá a versão e o dia', () => {
    const versoes = [
      { id: 'v1', numero: 1 },
      { id: 'v2', numero: 2 },
    ];
    const entregas = [
      { documento_versao_id: 'v1', entregue_em: '2026-12-01T10:00:00Z' },
      { documento_versao_id: 'v2', entregue_em: '2026-12-02T10:00:00Z' },
    ];
    expect(ultimaEntregaDoRelatorio(versoes, entregas)).toEqual({ versao: 2, entregueEm: '2026-12-02T10:00:00Z' });
    expect(ultimaEntregaDoRelatorio(versoes, [])).toBeNull();
  });

  it('D-317 · a recusa por falta de check-out chega à tela com o próprio código', () => {
    expect(falhaDoRelatorio('visita_sem_checkout')).toEqual({ codigo: 'visita_sem_checkout' });
    expect(falhaDoRelatorio('acao_fora_do_perfil')).toEqual({ codigo: 'sem_permissao' });
    expect(falhaDoRelatorio('defeito')).toEqual({ codigo: 'falha_no_servidor' });
  });
});

describe('T-409 · D-964 · eventos para avaliar', () => {
  it('lê a lista da RPC, mostra o dia no fuso da fazenda e ignora linhas estranhas', () => {
    const lidos = eventosParaAvaliarDa(
      [
        { tipo: 'visita', eventoId: 'v1', titulo: 'Visita mensal', quando: '2026-12-01' },
        { tipo: 'entrega', eventoId: 'e1', titulo: 'PAN 2027 v2', quando: '2026-12-02T02:30:00Z' },
        { tipo: 'outro', eventoId: 'x', titulo: 'x', quando: '2026-12-01' },
        { tipo: 'visita', titulo: 'sem id', quando: '2026-12-01' },
      ],
      'America/Cuiaba',
    );
    expect(lidos).toEqual([
      { tipo: 'visita', eventoId: 'v1', titulo: 'Visita mensal', quando: '01/12' },
      { tipo: 'entrega', eventoId: 'e1', titulo: 'PAN 2027 v2', quando: '01/12' },
    ]);
    expect(eventosParaAvaliarDa(null, 'America/Cuiaba')).toEqual([]);
  });
});
