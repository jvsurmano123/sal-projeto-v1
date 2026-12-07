import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { aplicarLancamento } from './aplicarLancamento.ts';
import type { FatoDoCampo, PayloadsDoCampo } from './lancamento.ts';
import type { AcaoDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

const AVALIACAO: PayloadsDoCampo['avaliacao_pasto'] = {
  pastoId: I.pastoIpe,
  condicao: 'boa',
  alturaCm: 30,
  infestacao: 2,
  soloExpostoPct: 10,
  invasoras: null,
  perfilInvasoras: null,
  cupins: 'nenhum',
  erosao: 'nenhuma',
  cerca: 'boa',
  cocho: 'bom',
  aguada: 'boa',
  agricultura: null,
  observacao: null,
};

function aplicar(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()) {
  return aplicarLancamento(pacote, lancamentoDeTeste(fato), HOJE_NO_CAMPO);
}

function codigo(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()): string {
  const aplicado = aplicar(fato, pacote);
  return aplicado.ok ? 'aceito' : aplicado.erro.codigo;
}

function depois(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()): PacoteDoCampo {
  const aplicado = aplicar(fato, pacote);
  if (!aplicado.ok) throw new Error(aplicado.erro.codigo);
  return aplicado.valor;
}

describe('D-095 · T-550 · a avaliação do pasto valida pasto, altura e porcentagens', () => {
  it('recusa pasto desconhecido', () => {
    expect(codigo({ tipo: 'avaliacao_pasto', payload: { ...AVALIACAO, pastoId: 'x' } })).toBe('pasto_nao_encontrado');
  });

  it('recusa altura negativa e porcentagem acima de cem', () => {
    expect(codigo({ tipo: 'avaliacao_pasto', payload: { ...AVALIACAO, alturaCm: -1 } })).toBe('altura_invalida');
    expect(codigo({ tipo: 'avaliacao_pasto', payload: { ...AVALIACAO, soloExpostoPct: 101 } })).toBe(
      'quantidade_invalida',
    );
  });
});

describe('D-331 · a chuva confere o retiro e as leituras', () => {
  const CHUVA: PayloadsDoCampo['chuva'] = {
    retiroId: I.retiroNorte,
    leituras: [{ pluviometroId: I.pluviometro, milimetros: 10 }],
  };

  it('recusa retiro desconhecido e chuva sem leituras', () => {
    expect(codigo({ tipo: 'chuva', payload: { ...CHUVA, retiroId: 'x' } })).toBe('retiro_nao_encontrado');
    expect(codigo({ tipo: 'chuva', payload: { ...CHUVA, leituras: [] } })).toBe('sem_itens');
  });
});

describe('D-328 · a vedação valida pasto e o período', () => {
  const VEDACAO: PayloadsDoCampo['vedacao'] = {
    pastoId: I.pastoBuriti,
    inicio: '2027-09-01',
    fim: '2027-10-01',
    motivo: 'vedacao',
  };

  it('recusa pasto desconhecido e fim antes do início', () => {
    expect(codigo({ tipo: 'vedacao', payload: { ...VEDACAO, pastoId: 'x' } })).toBe('pasto_nao_encontrado');
    expect(codigo({ tipo: 'vedacao', payload: { ...VEDACAO, inicio: '2027-09-02', fim: '2027-09-01' } })).toBe(
      'fim_antes_do_inicio',
    );
  });
});

describe('D-354 · D-829 · a baixa sanitária valida item, lote, cabeças e unidade', () => {
  const SANITARIO: PayloadsDoCampo['aplicacao_sanitaria'] = {
    itemId: I.itemVermifugo,
    loteId: I.loteGarrotes,
    cabecas: 1,
  };

  it('recusa item desconhecido, lote desconhecido e cabeças inválidas', () => {
    expect(codigo({ tipo: 'aplicacao_sanitaria', payload: { ...SANITARIO, itemId: 'x' } })).toBe('item_nao_encontrado');
    expect(codigo({ tipo: 'aplicacao_sanitaria', payload: { ...SANITARIO, loteId: 'x' } })).toBe('lote_nao_encontrado');
    expect(codigo({ tipo: 'aplicacao_sanitaria', payload: { ...SANITARIO, cabecas: 0 } })).toBe('cabecas_invalidas');
  });

  it('item em outra unidade não baixa insumo', () => {
    const calendarioSanitario = pacoteDoCampoDeTeste().calendarioSanitario.map((item) => ({ ...item, unidade: 'ml' }));
    const pacote = depois(
      { tipo: 'aplicacao_sanitaria', payload: SANITARIO },
      pacoteDoCampoDeTeste({ calendarioSanitario }),
    );
    expect(pacote.insumos).toEqual(pacoteDoCampoDeTeste({ calendarioSanitario }).insumos);
  });
});

describe('D-184 · o trato valida a operação, a área e o insumo aplicado', () => {
  const TRATO: PayloadsDoCampo['trato_executado'] = {
    operacaoId: I.operacao,
    pastoId: I.pastoIpe,
    areaFeitaHa: 1,
    quantidadeKg: 1,
  };

  it('recusa operação desconhecida e área não positiva', () => {
    expect(codigo({ tipo: 'trato_executado', payload: { ...TRATO, operacaoId: 'x' } })).toBe('operacao_nao_encontrada');
    expect(codigo({ tipo: 'trato_executado', payload: { ...TRATO, areaFeitaHa: 0 } })).toBe('quantidade_invalida');
  });
});

describe('D-354 · a ação feita e o comentário conferem a ação', () => {
  it('recusa ação desconhecida na conclusão e no comentário', () => {
    expect(codigo({ tipo: 'acao_feita', payload: { acaoId: 'x', observacao: null } })).toBe('acao_nao_encontrada');
    expect(codigo({ tipo: 'acao_comentada', payload: { acaoId: 'x', texto: 'Bom' } })).toBe('acao_nao_encontrada');
  });

  it('conclui só a ação escolhida e aceita comentário com texto', () => {
    const acoes = pacoteDoCampoDeTeste().acoes;
    const outra: AcaoDoCampo = {
      id: 'acao-2',
      titulo: 'Outra ação',
      detalhe: null,
      area: 'pasto',
      prioridade: 'media',
      prazo: '2026-12-01',
      responsavelId: I.usuario,
      origem: 'visita',
      situacao: 'aberta',
      feitaEm: null,
    };
    const pacote = depois(
      { tipo: 'acao_feita', payload: { acaoId: I.acao, observacao: null } },
      pacoteDoCampoDeTeste({ acoes: [...acoes, outra] }),
    );
    expect(pacote.acoes).toMatchObject([{ situacao: 'feita' }, { situacao: 'aberta' }]);
    expect(codigo({ tipo: 'acao_comentada', payload: { acaoId: I.acao, texto: 'Bom' } })).toBe('aceito');
  });
});
