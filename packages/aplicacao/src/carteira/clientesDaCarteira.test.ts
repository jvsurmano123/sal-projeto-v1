import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '@central/dominio/testes';
import { clientesDaCarteira, emRisco } from './clientesDaCarteira.ts';
import type { FazendaDaCarteira } from './fazendasDaSessao.ts';
import type { ResumoDaCarteira, SaudeDaFazenda } from './portas.ts';

const HOJE = diaDeTeste('2026-12-10');

const SEM_AREA = {
  nutricao: 'sem_base',
  pastagem: 'sem_base',
  sanidade: 'sem_base',
  rebanho: 'sem_base',
  rotina: 'sem_base',
} as const;

function fazenda(fazendaId: string, clienteId = 'cliente-1', nome = 'Cliente 1'): FazendaDaCarteira {
  return { fazendaId, nome: `Fazenda ${fazendaId}`, municipio: undefined, uf: undefined, clienteId, clienteNome: nome };
}

function saude(fazendaId: string, nota: number | null, extra: Partial<SaudeDaFazenda> = {}): SaudeDaFazenda {
  return {
    fazendaId,
    clienteId: 'cliente-1',
    situacao: nota === null ? 'sem_nota' : 'calculada',
    nota,
    faixa: nota === null ? 'sem_base' : nota >= 70 ? 'verde' : nota >= 40 ? 'amarelo' : 'vermelho',
    areas: SEM_AREA,
    ...extra,
  };
}

function resumo(parcial: Partial<ResumoDaCarteira> = {}): ResumoDaCarteira {
  return { saudes: [], contratos: [], ultimasVisitas: [], alertas: [], ...parcial };
}

describe('D-988 · D-1020 · a saúde do cliente é a pior entre as fazendas', () => {
  it('pega a menor nota e o pior semáforo das fazendas do cliente', () => {
    const [cliente] = clientesDaCarteira(
      [fazenda('a'), fazenda('b')],
      resumo({ saudes: [saude('a', 80), saude('b', 35)] }),
      HOJE,
    );
    expect(cliente).toMatchObject({ saude: 35, faixa: 'vermelho' });
  });

  it('a área mostra o pior estado entre as fazendas', () => {
    const [cliente] = clientesDaCarteira(
      [fazenda('a'), fazenda('b')],
      resumo({
        saudes: [
          saude('a', 80, { areas: { ...SEM_AREA, nutricao: 'vermelho', rebanho: 'verde' } }),
          saude('b', 90, { areas: { ...SEM_AREA, nutricao: 'verde', pastagem: 'amarelo' } }),
        ],
      }),
      HOJE,
    );
    expect(cliente?.areas).toEqual({
      nutricao: 'vermelho',
      pastagem: 'amarelo',
      sanidade: 'sem_base',
      rebanho: 'verde',
      rotina: 'sem_base',
    });
  });

  it('fazenda em implantação deixa o cliente em implantação até ter nota', () => {
    const [cliente] = clientesDaCarteira(
      [fazenda('a')],
      resumo({
        saudes: [{ ...saude('a', null), situacao: 'em_implantacao', faixa: 'em_implantacao' }],
      }),
      HOJE,
    );
    expect(cliente).toMatchObject({ saude: null, faixa: 'em_implantacao' });
  });

  it('uma fazenda com nota tira o cliente de implantação', () => {
    const [cliente] = clientesDaCarteira(
      [fazenda('a'), fazenda('b')],
      resumo({
        saudes: [{ ...saude('a', null), situacao: 'em_implantacao', faixa: 'em_implantacao' }, saude('b', 72)],
      }),
      HOJE,
    );
    expect(cliente).toMatchObject({ saude: 72, faixa: 'verde' });
  });
});

describe('D-624 · renovação e última visita do cliente', () => {
  it('conta os dias até o fim do contrato e marca o tom', () => {
    const [cliente] = clientesDaCarteira(
      [fazenda('a')],
      resumo({ contratos: [{ clienteId: 'cliente-1', fim: '2027-01-09' }] }),
      HOJE,
    );
    expect(cliente).toMatchObject({ renovacaoDia: '2027-01-09', renovacaoNota: 'em 30 dias', renovacaoTom: 'danger' });
  });

  it('contrato vencido aparece como vencido', () => {
    const [cliente] = clientesDaCarteira(
      [fazenda('a')],
      resumo({ contratos: [{ clienteId: 'cliente-1', fim: '2026-12-01' }] }),
      HOJE,
    );
    expect(cliente).toMatchObject({ renovacaoNota: 'vencido', renovacaoTom: 'danger' });
  });

  it('sem contrato não inventa data', () => {
    const [cliente] = clientesDaCarteira([fazenda('a')], resumo(), HOJE);
    expect(cliente).toMatchObject({ renovacaoDia: null, renovacaoNota: 'sem contrato', renovacaoTom: 'neutro' });
  });

  it('a última visita é a mais recente das fazendas do cliente', () => {
    const [cliente] = clientesDaCarteira(
      [fazenda('a'), fazenda('b')],
      resumo({
        ultimasVisitas: [
          { fazendaId: 'a', dia: '2026-11-02' },
          { fazendaId: 'b', dia: '2026-12-01' },
        ],
      }),
      HOJE,
    );
    expect(cliente?.ultimaVisita).toBe('2026-12-01');
  });
});

describe('T-101 · a carteira por cliente', () => {
  it('conta as fazendas e ordena pela pior saúde, sem nota no fim', () => {
    const clientes = clientesDaCarteira(
      [
        fazenda('a', 'cliente-1', 'Cliente um'),
        fazenda('b', 'cliente-1', 'Cliente um'),
        fazenda('c', 'cliente-2', 'Cliente dois'),
        fazenda('d', 'cliente-3', 'Cliente três'),
      ],
      resumo({ saudes: [saude('a', 80), saude('b', 90), saude('c', 35)] }),
      HOJE,
    );
    expect(clientes.map(({ clienteNome, fazendas, saude }) => ({ clienteNome, fazendas, saude }))).toEqual([
      { clienteNome: 'Cliente dois', fazendas: 1, saude: 35 },
      { clienteNome: 'Cliente um', fazendas: 2, saude: 80 },
      { clienteNome: 'Cliente três', fazendas: 1, saude: null },
    ]);
  });
});

describe('D-624 · cliente em risco é saúde baixa com renovação em até 60 dias', () => {
  const contrato = (fim: string) => resumo({ contratos: [{ clienteId: 'cliente-1', fim }] });

  it('saúde em atenção ou crítica com renovação próxima está em risco', () => {
    const [atencao] = clientesDaCarteira([fazenda('a')], { ...contrato('2027-02-01'), saudes: [saude('a', 55)] }, HOJE);
    const [critico] = clientesDaCarteira([fazenda('a')], { ...contrato('2027-01-01'), saudes: [saude('a', 20)] }, HOJE);
    expect(atencao !== undefined && emRisco(atencao)).toBe(true);
    expect(critico !== undefined && emRisco(critico)).toBe(true);
  });

  it('saúde na meta, renovação longe ou sem nota não está em risco', () => {
    const [naMeta] = clientesDaCarteira([fazenda('a')], { ...contrato('2027-01-01'), saudes: [saude('a', 90)] }, HOJE);
    const [longe] = clientesDaCarteira([fazenda('a')], { ...contrato('2027-06-01'), saudes: [saude('a', 20)] }, HOJE);
    const [semNota] = clientesDaCarteira([fazenda('a')], contrato('2027-01-01'), HOJE);
    expect([naMeta, longe, semNota].map((cliente) => cliente !== undefined && emRisco(cliente))).toEqual([
      false,
      false,
      false,
    ]);
  });
});
