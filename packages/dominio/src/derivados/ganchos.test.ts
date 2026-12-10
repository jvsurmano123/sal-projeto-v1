import { describe, expect, it } from 'vitest';
import { diaDeTeste, fusoDeTeste, instanteDeTeste } from '../testes/index.ts';
import {
  podeLembrarDoNps,
  npsSemResposta,
  transferenciaSemResposta,
  trimestreDaFazenda,
  type ClienteDoNps,
} from './index.ts';

describe('D-969 · D-993 · transferência sem resposta há 2 dias pelo relógio do servidor', () => {
  const sincronizadoEm = instanteDeTeste('2026-12-07T10:00:00Z');

  it('no limite exato de 2 dias, avisa o dono e o gerente uma vez', () => {
    expect(
      transferenciaSemResposta({ eventoId: 'evento-1', sincronizadoEm }, instanteDeTeste('2026-12-09T10:00:00Z')),
    ).toEqual({
      tipo: 'transferencia_sem_resposta',
      ocorrencia: 'transferencia:evento-1',
      origemId: 'evento-1',
      papeisDestinatarios: ['dono_cliente'],
      perfisDestinatarios: ['gerente'],
      gravidade: 'atencao',
      titulo: 'Transferência sem resposta',
      texto: 'Sem resposta do capataz em 2 dias.',
    });
  });

  it('não avisa antes dos 2 dias', () => {
    expect(
      transferenciaSemResposta({ eventoId: 'evento-1', sincronizadoEm }, instanteDeTeste('2026-12-09T09:59:59.999Z')),
    ).toBeNull();
  });
});

describe('D-964 · D-993 · NPS trimestral sem resposta há 7 dias', () => {
  const inicioDoTrimestre = diaDeTeste('2026-10-01');

  it('no sétimo dia, gera o lembrete único do trimestre para o dono', () => {
    expect(
      npsSemResposta({
        clienteId: 'cliente-1',
        trimestre: '2026-T4',
        inicioDoTrimestre,
        hoje: diaDeTeste('2026-10-08'),
        resposta: 'sem_resposta',
      }),
    ).toEqual({
      tipo: 'nps_sem_resposta',
      ocorrencia: 'nps:cliente-1:2026-T4',
      origemId: null,
      papeisDestinatarios: ['dono_cliente'],
      perfisDestinatarios: [],
      gravidade: 'atencao',
      titulo: 'NPS do trimestre sem resposta',
      texto: 'O NPS de 2026-T4 ainda não foi respondido.',
    });
  });

  it('não gera antes dos 7 dias nem quando já houve resposta', () => {
    expect(
      npsSemResposta({
        clienteId: 'cliente-1',
        trimestre: '2026-T4',
        inicioDoTrimestre,
        hoje: diaDeTeste('2026-10-07'),
        resposta: 'sem_resposta',
      }),
    ).toBeNull();
    expect(
      npsSemResposta({
        clienteId: 'cliente-1',
        trimestre: '2026-T4',
        inicioDoTrimestre,
        hoje: diaDeTeste('2026-12-09'),
        resposta: 'respondida',
      }),
    ).toBeNull();
  });
});

describe('D-964 · D-993 · trimestre da fazenda', () => {
  it.each([
    ['2026-01-01', '2026-T1', '2026-01-01'],
    ['2026-03-31', '2026-T1', '2026-01-01'],
    ['2026-04-01', '2026-T2', '2026-04-01'],
    ['2026-07-15', '2026-T3', '2026-07-01'],
    ['2026-10-01', '2026-T4', '2026-10-01'],
    ['2026-12-31', '2026-T4', '2026-10-01'],
  ])('em %s, o trimestre é %s e começa em %s', (dia, trimestre, inicio) => {
    expect(trimestreDaFazenda(diaDeTeste(dia))).toEqual({ trimestre, inicio: diaDeTeste(inicio) });
  });
});

describe('D-964 · D-993 · elegibilidade do NPS no domínio', () => {
  const INICIO = diaDeTeste('2026-10-01');
  const CUIABA = fusoDeTeste('America/Cuiaba');
  const cliente = (parcial: Partial<ClienteDoNps> = {}): ClienteDoNps => ({
    primeiraFazendaId: 'fazenda-1',
    fazendas: [{ id: 'fazenda-1', criadoEm: instanteDeTeste('2026-01-01T12:00:00Z'), fuso: CUIABA }],
    donosAtivos: 1,
    ...parcial,
  });

  it('libera só com fazenda anterior ao trimestre e dono ativo', () => {
    expect(podeLembrarDoNps(cliente(), INICIO)).toEqual({ primeiraFazendaId: 'fazenda-1' });
    expect(
      podeLembrarDoNps(
        cliente({
          fazendas: [{ id: 'fazenda-1', criadoEm: instanteDeTeste('2026-10-01T12:00:00Z'), fuso: CUIABA }],
        }),
        INICIO,
      ),
    ).toBeNull();
    expect(podeLembrarDoNps(cliente({ donosAtivos: 0 }), INICIO)).toBeNull();
    expect(podeLembrarDoNps(null, INICIO)).toBeNull();
  });

  it('conta o dia da criação pelo fuso da fazenda, não por UTC', () => {
    const criadaEm30DeSetembroPelaFazenda = cliente({
      fazendas: [{ id: 'fazenda-1', criadoEm: instanteDeTeste('2026-10-01T02:00:00Z'), fuso: CUIABA }],
    });
    const criadaEm1DeOutubroPelaFazenda = cliente({
      fazendas: [{ id: 'fazenda-1', criadoEm: instanteDeTeste('2026-10-01T05:00:00Z'), fuso: CUIABA }],
    });

    expect(podeLembrarDoNps(criadaEm30DeSetembroPelaFazenda, INICIO)).toEqual({ primeiraFazendaId: 'fazenda-1' });
    expect(podeLembrarDoNps(criadaEm1DeOutubroPelaFazenda, INICIO)).toBeNull();
  });
});
