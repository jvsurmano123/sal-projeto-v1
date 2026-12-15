import { describe, expect, it } from 'vitest';
import { instanteDeTeste, fusoDeTeste } from '@central/dominio/testes';
import { diaDeTeste } from '@central/dominio/testes';
import { criarMotorDeDerivadosEmMemoria, type DadosDoMotorEmMemoria } from '../testes/index.ts';
import { criarRecalcularDerivados } from './recalcularDerivados.ts';

const AGORA = instanteDeTeste('2026-12-09T12:00:00-04:00');
const FAZENDA = 'fazenda-1';
const CLIENTE = 'cliente-1';
const ROTINA_ATRASADA = {
  contrato: {
    contratoId: 'contrato-1',
    inicio: diaDeTeste('2026-01-01'),
    fim: diaDeTeste('2027-01-31'),
    frequencia: 'mensal',
  },
  ultimaVisitaConcluida: diaDeTeste('2026-10-01'),
  limites: { renovacao: { dias: 90 }, frequencia: { toleranciaDias: 7 } },
} as const;

function conteudo(inicial: Partial<DadosDoMotorEmMemoria> = {}): DadosDoMotorEmMemoria {
  return {
    agora: AGORA,
    fazenda: { id: FAZENDA, clienteId: CLIENTE, fuso: fusoDeTeste('America/Cuiaba'), ativa: true },
    ultimoLancamentoEm: instanteDeTeste('2026-12-04T12:00:00-04:00'),
    acoes: [
      {
        id: 'acao-1',
        titulo: 'Revisar sal',
        prazo: diaDeTeste('2026-12-08'),
        prioridade: 'alta',
        situacao: 'aberta',
      },
    ],
    transferencias: [{ eventoId: 'evento-1', sincronizadoEm: instanteDeTeste('2026-12-07T12:00:00-04:00') }],
    npsDoTrimestre: 'sem_resposta',
    ...inicial,
  };
}

function cenario(inicial: Partial<DadosDoMotorEmMemoria> = {}) {
  const emMemoria = criarMotorDeDerivadosEmMemoria(conteudo(inicial));
  const recalcular = criarRecalcularDerivados(emMemoria.portas);
  return Object.assign(emMemoria, { recalcular });
}

describe('D-993 · D-192 · recalcular os derivados de uma fazenda', () => {
  it('abre os alertas e registra os fatos dos dois ganchos na primeira execução', async () => {
    const c = cenario();

    expect(await c.recalcular({ fazendaId: FAZENDA })).toEqual({
      ok: true,
      valor: { fazendaId: FAZENDA, alertasAbertos: 2, alertasFechados: 0, fatosRegistrados: 2 },
    });
    expect(c.alertas.map((alerta) => alerta.tipo).sort()).toEqual(['acao_vencida', 'fazenda_sem_lancamentos']);
    expect([...c.fatos.values()].map((fato) => fato.tipo).sort()).toEqual([
      'nps_sem_resposta',
      'transferencia_sem_resposta',
    ]);
  });

  it('abre os alertas das fontes que existem e fecha quando todas somem', async () => {
    const c = cenario({
      fontes: {
        mortes: [{ id: 'morte-1', diaFato: diaDeTeste('2026-12-01'), cabecas: 30 }],
        rebanho: 1000,
        estoques: [{ suplementoId: 'suplemento-1', nome: 'Proteinado', saldoSacos: 5, consumoDiarioSacos: 1 }],
        sanidades: [{ itemId: 'item-1', nome: 'Raiva', ano: 2026, mes: 10, aplicada: false }],
        categoriasSemPlanoNoPan: [{ categoriaId: 'categoria-1', nome: 'Garrotes', comPlano: false }],
        limites: { mortalidade: { percentual: 2, janelaDias: 365 }, estoque: { dias: 10 } },
        rotina: ROTINA_ATRASADA,
      },
    });

    expect(await c.recalcular({ fazendaId: FAZENDA })).toMatchObject({
      ok: true,
      valor: { alertasAbertos: 8, alertasFechados: 0, fatosRegistrados: 2 },
    });
    expect(c.alertas.map((alerta) => alerta.tipo).sort()).toEqual([
      'acao_vencida',
      'categoria_sem_plano_no_pan',
      'estoque_acabando',
      'fazenda_sem_lancamentos',
      'mortalidade_anormal',
      'renovacao_proxima',
      'sanitario_atrasado',
      'visita_fora_da_frequencia',
    ]);
    expect(await c.recalcular({ fazendaId: FAZENDA })).toMatchObject({
      ok: true,
      valor: { alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 },
    });

    c.trocar({
      ultimoLancamentoEm: AGORA,
      acoes: [],
      transferencias: [],
      npsDoTrimestre: 'respondida',
      fontes: {
        mortes: [],
        rebanho: 0,
        estoques: [],
        sanidades: [],
        categoriasSemPlanoNoPan: [],
        limites: null,
        rotina: { ...ROTINA_ATRASADA, contrato: null, ultimaVisitaConcluida: null },
      },
    });
    expect(await c.recalcular({ fazendaId: FAZENDA })).toMatchObject({
      ok: true,
      valor: { alertasAbertos: 0, alertasFechados: 8, fatosRegistrados: 0 },
    });
  });

  it('não gera NPS sem fazenda elegível e usa a primeira fazenda do cliente', async () => {
    const sem = cenario({ npsCliente: null });
    await sem.recalcular({ fazendaId: FAZENDA });
    expect([...sem.fatos.values()].some((fato) => fato.tipo === 'nps_sem_resposta')).toBe(false);

    const com = cenario({
      npsCliente: {
        primeiraFazendaId: 'fazenda-0',
        fazendas: [
          {
            id: 'fazenda-0',
            criadoEm: instanteDeTeste('2020-01-01T12:00:00Z'),
            fuso: fusoDeTeste('America/Cuiaba'),
          },
        ],
        donosAtivos: 1,
      },
    });
    await com.recalcular({ fazendaId: FAZENDA });
    expect([...com.fatos.values()].find((fato) => fato.tipo === 'nps_sem_resposta')?.fazendaId).toBe('fazenda-0');
  });

  it('duas execuções iguais não regravam alerta nem fato, então a auditoria não cresce', async () => {
    const c = cenario();
    await c.recalcular({ fazendaId: FAZENDA });
    const escritasDaPrimeira = [...c.escritas];

    expect(await c.recalcular({ fazendaId: FAZENDA })).toEqual({
      ok: true,
      valor: { fazendaId: FAZENDA, alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 },
    });
    expect(c.escritas).toEqual(escritasDaPrimeira);
  });

  it('quando as condições somem, fecha os alertas e não repete o fechamento', async () => {
    const c = cenario();
    await c.recalcular({ fazendaId: FAZENDA });
    c.trocar({
      ultimoLancamentoEm: AGORA,
      acoes: [],
      transferencias: [],
      npsDoTrimestre: 'respondida',
    });

    expect(await c.recalcular({ fazendaId: FAZENDA })).toEqual({
      ok: true,
      valor: { fazendaId: FAZENDA, alertasAbertos: 0, alertasFechados: 2, fatosRegistrados: 0 },
    });
    expect(await c.recalcular({ fazendaId: FAZENDA })).toMatchObject({
      ok: true,
      valor: { alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 },
    });
  });

  it('fazenda inativa não escreve nada', async () => {
    const c = cenario({
      fazenda: { id: FAZENDA, clienteId: CLIENTE, fuso: fusoDeTeste('America/Cuiaba'), ativa: false },
    });

    expect(await c.recalcular({ fazendaId: FAZENDA })).toEqual({
      ok: true,
      valor: { fazendaId: FAZENDA, alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 },
    });
    expect(c.escritas).toEqual([]);
  });

  it('fazenda inexistente é recusada', async () => {
    const c = cenario({ fazenda: null });

    expect(await c.recalcular({ fazendaId: FAZENDA })).toEqual({
      ok: false,
      erro: { codigo: 'fazenda_nao_encontrada' },
    });
  });

  it('D-191 · D-964 · o dia da fazenda vale no fuso dela, não em UTC', async () => {
    const agora = instanteDeTeste('2026-12-10T03:30:00Z');
    const c = cenario({
      agora,
      ultimoLancamentoEm: agora,
      acoes: [
        {
          id: 'acao-1',
          titulo: 'Revisar sal',
          prazo: diaDeTeste('2026-12-09'),
          prioridade: 'media',
          situacao: 'aberta',
        },
      ],
      transferencias: [],
      npsDoTrimestre: 'respondida',
    });

    await c.recalcular({ fazendaId: FAZENDA });
    expect(c.alertas.some((alerta) => alerta.tipo === 'acao_vencida')).toBe(false);

    c.trocar({
      acoes: [
        {
          id: 'acao-1',
          titulo: 'Revisar sal',
          prazo: diaDeTeste('2026-12-08'),
          prioridade: 'media',
          situacao: 'aberta',
        },
      ],
    });
    await c.recalcular({ fazendaId: FAZENDA });
    expect(c.alertas.some((alerta) => alerta.tipo === 'acao_vencida')).toBe(true);
  });

  it('D-192 · alerta tratado não reabre enquanto a condição existe e fecha quando ela some', async () => {
    const c = cenario();
    c.alertas.push({
      id: 'tratado-1',
      tipo: 'acao_vencida',
      origemId: 'acao-1',
      situacao: 'tratado',
      gravidade: 'atencao',
    });

    await c.recalcular({ fazendaId: FAZENDA });
    expect(c.alertas.filter((alerta) => alerta.tipo === 'acao_vencida')).toHaveLength(1);
    expect(c.alertas.find((alerta) => alerta.id === 'tratado-1')?.situacao).toBe('tratado');

    c.trocar({ acoes: [], ultimoLancamentoEm: AGORA, transferencias: [], npsDoTrimestre: 'respondida' });
    await c.recalcular({ fazendaId: FAZENDA });
    expect(c.alertas.find((alerta) => alerta.id === 'tratado-1')?.situacao).toBe('fechado');
  });

  it('o lembrete do NPS só nasce no sétimo dia do trimestre', async () => {
    const c = cenario({
      agora: instanteDeTeste('2026-10-07T12:00:00-04:00'),
      ultimoLancamentoEm: instanteDeTeste('2026-10-07T12:00:00-04:00'),
      acoes: [],
      transferencias: [],
    });

    expect(await c.recalcular({ fazendaId: FAZENDA })).toMatchObject({ ok: true, valor: { fatosRegistrados: 0 } });

    c.trocar({ agora: instanteDeTeste('2026-10-08T12:00:00-04:00') });

    expect(await c.recalcular({ fazendaId: FAZENDA })).toMatchObject({ ok: true, valor: { fatosRegistrados: 1 } });
    expect(await c.recalcular({ fazendaId: FAZENDA })).toMatchObject({ ok: true, valor: { fatosRegistrados: 0 } });
  });
});

describe('D-941 · D-988 · D-993 · a nota de saúde do motor', () => {
  const PRIMEIRO_LANCAMENTO = instanteDeTeste('2026-01-05T12:00:00-04:00');

  it('grava a nota calculada com os componentes que existem', async () => {
    const c = cenario({ primeiroLancamentoEm: PRIMEIRO_LANCAMENTO });

    await c.recalcular({ fazendaId: FAZENDA });

    expect(c.saude).toEqual({
      situacao: 'calculada',
      nota: 76,
      notaSemSatisfacao: 76,
      faixa: 'verde',
      faixaSemSatisfacao: 'verde',
      areas: {
        nutricao: 'sem_base',
        pastagem: 'sem_base',
        sanidade: 'sem_base',
        rebanho: 'sem_base',
        rotina: 'verde',
      },
      componentes: { alertas: 72, rotina: 79 },
      regraVersao: '1',
    });
  });

  it('não regrava a nota quando nada muda', async () => {
    const c = cenario({ primeiroLancamentoEm: PRIMEIRO_LANCAMENTO });
    await c.recalcular({ fazendaId: FAZENDA });
    const escritas = [...c.escritas];

    await c.recalcular({ fazendaId: FAZENDA });

    expect(c.escritas).toEqual(escritas);
    expect(c.gravacoesDaSaude).toEqual(['completa+consultor']);
  });

  it('D-643 · quando só a satisfação muda, regrava a completa e não toca na nota do consultor', async () => {
    const c = cenario({ primeiroLancamentoEm: PRIMEIRO_LANCAMENTO });
    await c.recalcular({ fazendaId: FAZENDA });

    c.trocar({ notaDoNps: 10 });
    await c.recalcular({ fazendaId: FAZENDA });

    expect(c.saude?.nota).toBe(80);
    expect(c.saude?.notaSemSatisfacao).toBe(76);
    expect(c.gravacoesDaSaude).toEqual(['completa+consultor', 'completa']);
  });

  it('quando muda o que o consultor vê, regrava as duas notas', async () => {
    const c = cenario({ primeiroLancamentoEm: PRIMEIRO_LANCAMENTO });
    await c.recalcular({ fazendaId: FAZENDA });

    c.trocar({ indicadores: [{ area: 'rebanho', estado: 'danger', peso: 1 }] });
    await c.recalcular({ fazendaId: FAZENDA });

    expect(c.saude).toMatchObject({ notaSemSatisfacao: 42, areas: { rebanho: 'vermelho' } });
    expect(c.gravacoesDaSaude).toEqual(['completa+consultor', 'completa+consultor']);
  });

  it('cliente novo fica em implantação até completar 30 dias de lançamentos', async () => {
    const c = cenario();

    await c.recalcular({ fazendaId: FAZENDA });

    expect(c.saude).toMatchObject({ situacao: 'em_implantacao', nota: null, faixa: 'em_implantacao' });
  });
});
