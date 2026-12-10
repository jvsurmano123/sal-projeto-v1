import { describe, expect, it } from 'vitest';
import {
  conferirDecisaoDaTransferencia,
  conferirDecisaoDoLancamento,
  conferirRevisaoDoLancamento,
} from './aprovacaoDoLancamento.ts';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '../testes/index.ts';
import { anotarNoHistorico, aplicarLancamento } from './aplicarLancamento.ts';
import { lotesACaminho } from './transferenciaPendente.ts';
import type { FatoDoCampo, Instante, UsuarioParaAutorizar } from '../index.ts';
import { paraInstante } from '../compartilhado/datas.ts';

const AUTOR = 'autor-do-lancamento';
const CAPATAZ_DESTINO = 'capataz-do-destino';
const CAPATAZ_OUTRO = 'capataz-de-outro-retiro';
const AGORA = paraInstante(Date.parse('2026-12-03T12:00:00.000Z'));
const DOIS_DIAS_DEPOIS = paraInstante(Date.parse('2026-12-06T12:00:00.000Z'));

const TRANSFERENCIA: FatoDoCampo = {
  tipo: 'transferencia',
  payload: {
    loteId: I.loteGarrotes,
    destinos: [
      {
        pastoId: I.pastoSul,
        juntarComLoteId: null,
        novoNome: 'Garrotes do Sul',
        linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 10 }],
      },
    ],
  },
};

const COMPRA: FatoDoCampo = {
  tipo: 'compra',
  payload: {
    loteId: null,
    novoNome: 'Novo lote',
    pastoId: I.pastoSul,
    linhas: [
      {
        categoriaId: I.garrote,
        sexo: 'macho',
        era: '2026-01',
        racaId: null,
        racaFazendaId: null,
        cabecas: 10,
        pesoMedioKg: null,
      },
    ],
    gta: null,
  },
};

const VENDA: FatoDoCampo = {
  tipo: 'venda',
  payload: {
    loteId: I.loteGarrotes,
    linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 10 }],
    pesoVivoKg: null,
    gta: null,
  },
};

const ABATE: FatoDoCampo = {
  tipo: 'abate',
  payload: {
    loteId: I.loteGarrotes,
    linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 10 }],
    pesoVivoKg: 500,
    pesoCarcacaKg: 250,
    gta: null,
  },
};

const AJUSTE: FatoDoCampo = {
  tipo: 'estoque_ajuste',
  payload: { insumoId: I.sal, quilosContados: 10, saldoNaContagem: 8, motivo: 'contagem' },
};

const MORTE: FatoDoCampo = {
  tipo: 'morte',
  payload: {
    loteId: I.loteGarrotes,
    composicaoId: I.linhaGarrotes,
    cabecas: 1,
    causaId: I.raiva,
    descricao: null,
    observacao: null,
  },
};

const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  vinculos: [{ papel: 'dono_cliente', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

const CONSULTOR: UsuarioParaAutorizar = {
  id: 'consultor',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: ['consultor'],
};

function capataz(id: string, retiros: readonly string[]): UsuarioParaAutorizar {
  return { ...usuarioDoCampo('capataz', retiros), id };
}

const PACOTE = pacoteDoCampoDeTeste({ capatazes: [{ usuarioId: CAPATAZ_DESTINO, retiros: [I.retiroSul] }] });
const PACOTE_SEM_CAPATAZ = pacoteDoCampoDeTeste({ capatazes: [] });

function decidir(
  tipo: FatoDoCampo,
  usuario: UsuarioParaAutorizar,
  opcoes: {
    readonly pacote?: typeof PACOTE;
    readonly agora?: Instante;
    readonly gravadoEm?: Instante;
    readonly registradoEm?: string;
    readonly autorId?: string;
  } = {},
) {
  const lancamento = lancamentoDeTeste(
    tipo,
    opcoes.registradoEm === undefined ? {} : { registradoEm: opcoes.registradoEm },
  );
  return conferirDecisaoDoLancamento({
    usuario,
    fazendaId: I.fazenda,
    pacote: opcoes.pacote ?? PACOTE,
    lancamento,
    autorId: opcoes.autorId ?? AUTOR,
    gravadoEm: opcoes.gravadoEm ?? AGORA,
    agora: opcoes.agora ?? AGORA,
  });
}

function codigo(resultado: ReturnType<typeof decidir>): string {
  return resultado.ok ? 'ok' : resultado.erro.codigo;
}

describe('D-967 · transferência entre retiros', () => {
  it('o capataz do retiro de destino aprova', () => {
    expect(codigo(decidir(TRANSFERENCIA, capataz(CAPATAZ_DESTINO, [I.retiroSul])))).toBe('ok');
  });

  it('capataz de outro retiro não aprova', () => {
    expect(codigo(decidir(TRANSFERENCIA, capataz(CAPATAZ_OUTRO, [I.retiroNorte])))).toBe(
      'transferencia_so_pelo_capataz_do_destino',
    );
  });

  it('gerente, dono e admin só recebem depois de dois dias quando há capataz', () => {
    for (const quem of [usuarioDoCampo('gerente'), DONO, usuarioDoCampo('admin')]) {
      expect(codigo(decidir(TRANSFERENCIA, quem))).toBe('transferencia_antes_dos_dois_dias');
      expect(codigo(decidir(TRANSFERENCIA, quem, { agora: DOIS_DIAS_DEPOIS }))).toBe('ok');
    }
  });

  it('D-991 · os dois dias contam da gravação no servidor, não do relógio do aparelho', () => {
    const aparelhoAtrasado = { registradoEm: '2026-11-30T12:00:00.000Z' };
    expect(codigo(decidir(TRANSFERENCIA, usuarioDoCampo('admin'), aparelhoAtrasado))).toBe(
      'transferencia_antes_dos_dois_dias',
    );
    expect(
      codigo(decidir(TRANSFERENCIA, usuarioDoCampo('admin'), { ...aparelhoAtrasado, agora: DOIS_DIAS_DEPOIS })),
    ).toBe('ok');
  });

  it('D-991 · retiro sem capataz vai para o gerente e o dono, sem esperar', () => {
    expect(codigo(decidir(TRANSFERENCIA, usuarioDoCampo('gerente'), { pacote: PACOTE_SEM_CAPATAZ }))).toBe('ok');
    expect(codigo(decidir(TRANSFERENCIA, DONO, { pacote: PACOTE_SEM_CAPATAZ }))).toBe('ok');
    expect(codigo(decidir(TRANSFERENCIA, usuarioDoCampo('admin'), { pacote: PACOTE_SEM_CAPATAZ }))).toBe('ok');
  });
});

describe('D-970 · compra, venda e abate', () => {
  it('só admin ou dono aprova e rejeita', () => {
    for (const tipo of [COMPRA, VENDA, ABATE]) {
      expect(codigo(decidir(tipo, usuarioDoCampo('admin')))).toBe('ok');
      expect(codigo(decidir(tipo, DONO))).toBe('ok');
      expect(codigo(decidir(tipo, usuarioDoCampo('gerente')))).toBe('compra_venda_abate_so_admin_ou_dono');
      expect(codigo(decidir(tipo, usuarioDoCampo('capataz')))).toBe('compra_venda_abate_so_admin_ou_dono');
    }
  });
});

describe('D-971 · ajuste de estoque', () => {
  it('sempre gerente ou dono', () => {
    expect(codigo(decidir(AJUSTE, usuarioDoCampo('gerente')))).toBe('ok');
    expect(codigo(decidir(AJUSTE, DONO))).toBe('ok');
    expect(codigo(decidir(AJUSTE, usuarioDoCampo('admin')))).toBe('ok');
  });
});

describe('D-991 · ninguém decide o próprio lançamento', () => {
  it('nem o capataz do destino, nem na revisão', () => {
    expect(codigo(decidir(TRANSFERENCIA, capataz(CAPATAZ_DESTINO, [I.retiroSul]), { autorId: CAPATAZ_DESTINO }))).toBe(
      'nao_pode_decidir_o_proprio_lancamento',
    );
    expect(
      conferirRevisaoDoLancamento({ usuario: usuarioDoCampo('admin'), fazendaId: I.fazenda, autorId: I.usuario }),
    ).toEqual({ ok: false, erro: { codigo: 'nao_pode_decidir_o_proprio_lancamento' } });
  });

  it('a revisão é do admin ou do consultor', () => {
    expect(
      conferirRevisaoDoLancamento({ usuario: usuarioDoCampo('admin'), fazendaId: I.fazenda, autorId: AUTOR }),
    ).toEqual({
      ok: true,
      valor: null,
    });
    expect(conferirRevisaoDoLancamento({ usuario: CONSULTOR, fazendaId: I.fazenda, autorId: AUTOR })).toEqual({
      ok: true,
      valor: null,
    });
    expect(
      conferirRevisaoDoLancamento({ usuario: usuarioDoCampo('capataz'), fazendaId: I.fazenda, autorId: AUTOR }),
    ).toEqual({ ok: false, erro: { codigo: 'revisao_so_por_admin_ou_consultor' } });
  });

  it('lançamento que não passa por aprovação é recusado', () => {
    expect(codigo(decidir(MORTE, usuarioDoCampo('admin')))).toBe('lancamento_sem_aprovacao');
  });
});

function pendente(sincronizadoEm: string | null = '2026-12-03T12:00:00.000Z') {
  return {
    eventoId: 'evento-da-transferencia',
    autorId: AUTOR,
    registradoEm: '2026-12-03T12:00:00.000Z',
    ...(sincronizadoEm === null ? {} : { sincronizadoEm }),
    loteId: I.loteGarrotes,
    pastoDeOrigemId: I.pastoBuriti,
    pastosDeDestino: [I.pastoSul],
    cabecasPorPasto: [{ pastoId: I.pastoSul, cabecas: 100 }],
    cabecas: 100,
  } as const;
}

function decidirPendente(
  usuario: UsuarioParaAutorizar,
  opcoes: {
    readonly pacote?: typeof PACOTE;
    readonly agora?: Instante;
    readonly pendente?: ReturnType<typeof pendente>;
  } = {},
) {
  return conferirDecisaoDaTransferencia({
    usuario,
    fazendaId: I.fazenda,
    pacote: opcoes.pacote ?? PACOTE,
    pendente: opcoes.pendente ?? pendente(),
    agora: opcoes.agora ?? AGORA,
  });
}

describe('D-967 · recebimento pelo capataz do retiro de destino', () => {
  it('o capataz do destino vê e aprova o pedido', () => {
    expect(decidirPendente(capataz(CAPATAZ_DESTINO, [I.retiroSul])).ok).toBe(true);
  });

  it('admin, dono e gerente só recebem depois de dois dias; sem capataz, recebem direto', () => {
    for (const quem of [usuarioDoCampo('admin'), DONO, usuarioDoCampo('gerente')]) {
      expect(decidirPendente(quem).ok).toBe(false);
      expect(decidirPendente(quem, { agora: DOIS_DIAS_DEPOIS }).ok).toBe(true);
      expect(decidirPendente(quem, { pacote: PACOTE_SEM_CAPATAZ }).ok).toBe(true);
    }
  });

  it('hora do servidor malformada falha fechada em vez de derrubar a tela', () => {
    expect(
      decidirPendente(usuarioDoCampo('admin'), { pendente: pendente('nao-e-data'), agora: DOIS_DIAS_DEPOIS }),
    ).toEqual({ ok: false, erro: { codigo: 'transferencia_antes_dos_dois_dias' } });
  });

  it('sem a hora do servidor, gerente e dono não recebem, mesmo depois de dois dias', () => {
    for (const quem of [usuarioDoCampo('admin'), DONO, usuarioDoCampo('gerente')]) {
      expect(decidirPendente(quem, { pendente: pendente(null), agora: DOIS_DIAS_DEPOIS })).toEqual({
        ok: false,
        erro: { codigo: 'transferencia_antes_dos_dois_dias' },
      });
    }
    expect(decidirPendente(capataz(CAPATAZ_DESTINO, [I.retiroSul]), { pendente: pendente(null) }).ok).toBe(true);
  });

  it('ninguém recebe o próprio pedido', () => {
    expect(decidirPendente({ ...capataz(CAPATAZ_DESTINO, [I.retiroSul]), id: AUTOR })).toEqual({
      ok: false,
      erro: { codigo: 'nao_pode_decidir_o_proprio_lancamento' },
    });
  });
});

describe('D-991 · lote a caminho', () => {
  it('recusa evento no lote a caminho e deixa a própria transferência ser aprovada', () => {
    const pendente = lancamentoDeTeste(TRANSFERENCIA);
    const pacotePendente = anotarNoHistorico(PACOTE, pendente, { autorId: AUTOR, situacao: 'aguardando_aprovacao' });

    expect(lotesACaminho(pacotePendente).has(I.loteGarrotes)).toBe(true);
    expect(aplicarLancamento(pacotePendente, lancamentoDeTeste(MORTE), '2026-12-03')).toEqual({
      ok: false,
      erro: { codigo: 'lote_a_caminho', campo: 'loteId' },
    });
    expect(aplicarLancamento(pacotePendente, pendente, '2026-12-03').ok).toBe(true);
  });
});
