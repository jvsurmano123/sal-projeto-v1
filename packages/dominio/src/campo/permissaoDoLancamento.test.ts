import { describe, expect, it } from 'vitest';
import type { PerfilDaFazenda } from '../autorizacao/autorizar.ts';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '../testes/index.ts';
import type { FatoDoCampo } from './lancamento.ts';
import { autorizarLancamento } from './permissaoDoLancamento.ts';

const FATOS = {
  distribuicao: {
    tipo: 'distribuicao',
    payload: {
      cochoId: I.cochoBuriti,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos: 1,
      instrucaoSacos: null,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
    },
  },
  batida: {
    tipo: 'batida',
    payload: { suplementoId: I.mineral, formulaVersaoId: I.formulaV2, sacos: 1, extras: [], observacao: null },
  },
  contagem: {
    tipo: 'estoque_ajuste',
    payload: { insumoId: I.sal, quilosContados: 1, saldoNaContagem: 1, motivo: 'x' },
  },
  morte: {
    tipo: 'morte',
    payload: {
      loteId: I.loteGarrotes,
      composicaoId: I.linhaGarrotes,
      cabecas: 1,
      causaId: I.raiva,
      descricao: null,
      observacao: null,
    },
  },
  transferencia: {
    tipo: 'transferencia',
    payload: {
      loteId: I.loteGarrotes,
      destinos: [
        {
          pastoId: I.pastoIpe,
          juntarComLoteId: null,
          novoNome: null,
          linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
        },
      ],
    },
  },
  transferenciaEntreRetiros: {
    tipo: 'transferencia',
    payload: {
      loteId: I.loteGarrotes,
      destinos: [
        {
          pastoId: I.pastoSul,
          juntarComLoteId: null,
          novoNome: null,
          linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
        },
      ],
    },
  },
  venda: { tipo: 'venda', payload: { loteId: I.loteGarrotes, linhas: [], pesoVivoKg: null, gta: null } },
  chuva: { tipo: 'chuva', payload: { retiroId: I.retiroNorte, leituras: [] } },
  sanitario: { tipo: 'aplicacao_sanitaria', payload: { itemId: I.itemVermifugo, loteId: I.loteGarrotes, cabecas: 1 } },
  trato: {
    tipo: 'trato_executado',
    payload: { operacaoId: I.operacao, pastoId: I.pastoIpe, areaFeitaHa: 1, quantidadeKg: 1 },
  },
  acao: { tipo: 'acao_feita', payload: { acaoId: I.acao, observacao: null } },
  vedacao: {
    tipo: 'vedacao',
    payload: { pastoId: I.pastoIpe, inicio: '2027-01-01', fim: '2027-01-02', motivo: 'vedacao' },
  },
} as const satisfies Readonly<Record<string, FatoDoCampo>>;

function decisao(perfil: PerfilDaFazenda, fato: FatoDoCampo, retiros?: ReadonlyArray<string>) {
  const autorizado = autorizarLancamento(pacoteDoCampoDeTeste(), fato, usuarioDoCampo(perfil, retiros));
  return autorizado.ok ? autorizado.valor : autorizado.erro.codigo;
}

const NAO = 'acao_fora_do_perfil';
const VISITA = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const CONSULTOR = {
  id: 'consultor',
  vinculos: [{ papel: 'consultor_responsavel' as const, fazendaId: I.fazenda }],
  equipeMaxima: ['consultor' as const],
};
const FATO_DA_VISITA = {
  tipo: 'visita_aberta' as const,
  payload: {
    visitaId: VISITA,
    objetivo: 'Visita',
    hora: '08:30',
    local: { latitude: -15.5, longitude: -56.1, precisaoEmMetros: 5 },
    em: '2026-12-09T08:30:00-04:00',
  },
};
const VISITA_ENCERRADA = {
  tipo: 'visita_encerrada' as const,
  payload: {
    visitaId: VISITA,
    local: { latitude: -15.5, longitude: -56.1, precisaoEmMetros: 5 },
    em: '2026-12-09T11:05:00-04:00',
    tempoNaFazendaMinutos: 155,
  },
};
const APROVA = 'pode_com_aprovacao';

describe('D-058 · quem pode lançar cada fato do campo', () => {
  it.each([
    ['distribuicao', ['pode', 'pode', 'pode', NAO, 'pode', NAO]],
    ['batida', ['pode', 'pode', NAO, NAO, 'pode', NAO]],
    ['contagem', ['pode', APROVA, NAO, NAO, NAO, NAO]],
    ['morte', ['pode', 'pode', 'pode', 'pode', NAO, NAO]],
    ['transferencia', ['pode', 'pode', 'pode', 'pode', NAO, NAO]],
    ['venda', ['pode', APROVA, APROVA, NAO, NAO, NAO]],
    ['chuva', ['pode', 'pode', 'pode', 'pode', NAO, NAO]],
    ['sanitario', ['pode', 'pode', 'pode', 'pode', NAO, NAO]],
    ['trato', ['pode', 'pode', 'pode', NAO, NAO, NAO]],
    ['acao', ['pode', 'pode', 'pode', 'pode', 'pode', NAO]],
    ['vedacao', [NAO, NAO, NAO, NAO, NAO, NAO]],
  ] as const)('%s', (nome, esperadas) => {
    const perfis = ['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'] as const;
    expect(perfis.map((perfil) => decisao(perfil, FATOS[nome]))).toEqual(esperadas);
  });

  it('D-967 · entre retiros, a transferência continua pedindo aprovação', () => {
    const perfis = ['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'] as const;
    expect(perfis.map((perfil) => decisao(perfil, FATOS.transferenciaEntreRetiros))).toEqual([
      'pode',
      APROVA,
      APROVA,
      APROVA,
      NAO,
      NAO,
    ]);
  });

  it('D-058 · o capataz só transfere direto no retiro dele', () => {
    const autorizado = autorizarLancamento(
      pacoteDoCampoDeTeste(),
      FATOS.transferencia,
      usuarioDoCampo('capataz', [I.retiroSul]),
    );
    expect(autorizado).toMatchObject({ erro: { codigo: 'retiro_fora_do_escopo', retiroId: I.retiroNorte } });
  });

  it('D-716 · quem teve lançar rebanho desligado não move o lote', () => {
    const autorizado = autorizarLancamento(
      pacoteDoCampoDeTeste(),
      FATOS.transferencia,
      usuarioDoCampo('vaqueiro', [I.retiroNorte], { lancar_rebanho: 'desliga' }),
    );
    expect(autorizado).toMatchObject({ erro: { codigo: 'acao_desligada_para_o_usuario' } });
  });

  it('um destino no mesmo retiro e outro fora pede aprovação', () => {
    const misto: FatoDoCampo = {
      tipo: 'transferencia',
      payload: {
        loteId: I.loteGarrotes,
        destinos: [
          {
            pastoId: I.pastoIpe,
            juntarComLoteId: null,
            novoNome: null,
            linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 60 }],
          },
          {
            pastoId: I.pastoSul,
            juntarComLoteId: null,
            novoNome: null,
            linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 40 }],
          },
        ],
      },
    };
    expect(decisao('vaqueiro', misto)).toBe(APROVA);
  });

  it('o capataz só lança no retiro dele', () => {
    expect(decisao('capataz', FATOS.morte, [I.retiroSul])).toBe('retiro_fora_do_escopo');
    expect(decisao('capataz', FATOS.distribuicao, [I.retiroSul])).toBe('retiro_fora_do_escopo');
  });

  it('D-948 · o consultor abre e encerra a visita; a fazenda não', () => {
    const aberta = autorizarLancamento(pacoteDoCampoDeTeste(), FATO_DA_VISITA, CONSULTOR);
    const encerrada = autorizarLancamento(pacoteDoCampoDeTeste(), VISITA_ENCERRADA, CONSULTOR);
    expect(aberta.ok && aberta.valor).toBe('pode');
    expect(encerrada.ok && encerrada.valor).toBe('pode');
    expect(decisao('admin', FATO_DA_VISITA)).toBe(NAO);
    expect(decisao('capataz', VISITA_ENCERRADA)).toBe(NAO);
  });

  it('o retroativo é só do admin', () => {
    const fato = { ...FATOS.distribuicao, payload: { ...FATOS.distribuicao.payload, modo: 'retroativo' as const } };
    expect(decisao('admin', fato)).toBe('pode');
    expect(decisao('gerente', fato)).toBe(NAO);
  });
});
