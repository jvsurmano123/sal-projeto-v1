import { describe, expect, it } from 'vitest';
import { validarPlanoDeTratos, type CadastroDoPlanoDeTratos, type OperacaoInformadaDoTrato } from './planoDeTratos.ts';

const AROEIRA = 'pasto-aroeira';
const IPE = 'pasto-ipe';
const SEM_AREA = 'pasto-sem-area';
const CALCARIO = 'insumo-calcario';
const UREIA = 'insumo-ureia';

const CADASTRO: CadastroDoPlanoDeTratos = {
  insumos: [CALCARIO, UREIA],
  pastos: [
    { id: AROEIRA, areaOficialHa: 40 },
    { id: IPE, areaOficialHa: 30 },
    { id: SEM_AREA, areaOficialHa: null },
  ],
};

const CALAGEM: OperacaoInformadaDoTrato = {
  id: 'operacao-calagem',
  nome: 'Calagem das águas',
  insumoId: CALCARIO,
  doseKgHa: 2000,
  mes: 9,
  pastos: [
    { pastoId: AROEIRA, areaHa: 40 },
    { pastoId: IPE, areaHa: 12.5 },
  ],
};

const ADUBACAO: OperacaoInformadaDoTrato = {
  id: 'operacao-adubacao',
  nome: 'Adubação de cobertura',
  insumoId: UREIA,
  doseKgHa: 150,
  mes: 12,
  pastos: [{ pastoId: IPE, areaHa: 30 }],
};

function validar(...operacoes: ReadonlyArray<OperacaoInformadaDoTrato>) {
  return validarPlanoDeTratos({ operacoes }, CADASTRO);
}

function erroDe(operacao: OperacaoInformadaDoTrato) {
  const validado = validar(operacao);
  return validado.ok ? undefined : validado.erro;
}

describe('D-327 · D-099a · plano de tratos: operações com insumo da fazenda e área por pasto', () => {
  it('aceita operações com insumo ativo, dose positiva, mês do ano e área até a oficial de cada pasto', () => {
    expect(validar(CALAGEM, ADUBACAO)).toEqual({ ok: true, valor: { operacoes: [CALAGEM, ADUBACAO] } });
  });

  it('plano vazio é válido', () => {
    expect(validar().ok).toBe(true);
  });

  it('a mesma operação (id gerado no aparelho) duas vezes é recusada', () => {
    expect(validar(CALAGEM, { ...ADUBACAO, id: CALAGEM.id })).toEqual({
      ok: false,
      erro: { codigo: 'operacao_repetida', campo: 'operacoes.1.id', operacaoId: CALAGEM.id },
    });
  });

  it('nome em branco é recusado', () => {
    expect(erroDe({ ...CALAGEM, nome: '   ' })).toEqual({ codigo: 'nome_vazio', campo: 'operacoes.0.nome' });
  });

  it('mês fora de 1 a 12 e dose não positiva são recusados', () => {
    expect(erroDe({ ...CALAGEM, mes: 13 })).toEqual({
      codigo: 'mes_do_ano_invalido',
      campo: 'operacoes.0.mes',
      informado: 13,
    });
    expect(erroDe({ ...CALAGEM, doseKgHa: 0 })).toEqual({
      codigo: 'dose_invalida',
      campo: 'operacoes.0.doseKgHa',
      informado: 0,
    });
  });

  it('insumo que não está ativo na fazenda é recusado', () => {
    expect(erroDe({ ...CALAGEM, insumoId: 'insumo-de-outra-fazenda' })).toEqual({
      codigo: 'insumo_fora_da_fazenda',
      campo: 'operacoes.0.insumoId',
      insumoId: 'insumo-de-outra-fazenda',
    });
  });

  it('operação sem pasto é recusada', () => {
    expect(erroDe({ ...CALAGEM, pastos: [] })).toEqual({ codigo: 'operacao_sem_pasto', campo: 'operacoes.0.pastos' });
  });

  it('o mesmo pasto duas vezes na operação é recusado', () => {
    expect(erroDe({ ...CALAGEM, pastos: [...CALAGEM.pastos, { pastoId: AROEIRA, areaHa: 1 }] })).toEqual({
      codigo: 'pasto_repetido',
      campo: 'operacoes.0.pastos.2.pastoId',
      pastoId: AROEIRA,
    });
  });

  it('pasto que não está ativo na fazenda é recusado', () => {
    expect(erroDe({ ...CALAGEM, pastos: [{ pastoId: 'pasto-de-outra-fazenda', areaHa: 5 }] })).toEqual({
      codigo: 'pasto_fora_da_fazenda',
      campo: 'operacoes.0.pastos.0.pastoId',
      pastoId: 'pasto-de-outra-fazenda',
    });
  });

  it('área zero, área acima da oficial e pasto sem área oficial são recusados', () => {
    expect(erroDe({ ...CALAGEM, pastos: [{ pastoId: IPE, areaHa: 0 }] })).toEqual({
      codigo: 'area_invalida',
      campo: 'operacoes.0.pastos.0.areaHa',
      informado: 0,
    });
    expect(erroDe({ ...CALAGEM, pastos: [{ pastoId: IPE, areaHa: 30.01 }] })).toEqual({
      codigo: 'area_acima_da_oficial',
      campo: 'operacoes.0.pastos.0.areaHa',
      informado: 30.01,
      areaOficialHa: 30,
    });
    expect(erroDe({ ...CALAGEM, pastos: [{ pastoId: SEM_AREA, areaHa: 3 }] })).toEqual({
      codigo: 'pasto_sem_area_oficial',
      campo: 'operacoes.0.pastos.0.pastoId',
      pastoId: SEM_AREA,
    });
  });
});
