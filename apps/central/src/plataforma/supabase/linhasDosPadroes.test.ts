import { describe, expect, it } from 'vitest';
import {
  ajusteDaFazendaDasLinhas,
  curvasDeGanhoDasLinhas,
  forrageirasDasLinhas,
  manejoDaLinha,
  tamanhoMaximoDasLinhas,
  uaDeReferenciaDasLinhas,
  versoesVigentesDasLinhas,
  type LinhaDaCategoria,
  type LinhaDaCurvaDeGanho,
  type LinhaDaForrageira,
} from './linhasDosPadroes';

const BRAQUIARAO: LinhaDaForrageira = {
  codigo: 'braquiarao',
  producao_potencial_kg_ms_ha: 11000,
  diferimento_kg_ms_ha: 6500,
  densidade_kg_ms_cm: 90,
  dias_safra: 150,
  altura_entrada_cm: 45,
  altura_saida_cm: 25,
};

const UA_DA_D906: ReadonlyArray<LinhaDaCategoria> = [
  ['bezerro_mamando', 0.25],
  ['bezerra_mamando', 0.25],
  ['bezerro_desmamado', 0.45],
  ['bezerra_desmamada', 0.45],
  ['garrote', 0.7],
  ['tourinho', 0.75],
  ['novilha', 0.65],
  ['boi_magro', 0.95],
  ['novilha_erada', 0.8],
  ['boi_terminacao', 1.15],
  ['vaca_solteira', 1],
  ['vaca_prenhe', 1.05],
  ['vaca_com_cria', 1],
  ['primipara', 0.95],
  ['vaca_descarte', 1],
  ['touro', 1.6],
  ['touro_descarte', 1.6],
  ['rufiao', 1.1],
].map(([codigo, ua]) => ({ codigo: String(codigo), ua_referencia: Number(ua) }));

describe('D-047 · a versão vigente de cada padrão é a publicada de maior número', () => {
  it('escolhe a maior versão de cada tipo', () => {
    expect(
      versoesVigentesDasLinhas([
        { id: 'c1', tipo: 'categorias', numero: 1 },
        { id: 'f1', tipo: 'forrageiras', numero: 1 },
        { id: 'f2', tipo: 'forrageiras', numero: 2 },
        { id: 'm1', tipo: 'parametros_manejo', numero: 1 },
      ]),
    ).toEqual({
      ok: true,
      valor: {
        categorias: { id: 'c1', numero: 1 },
        forrageiras: { id: 'f2', numero: 2 },
        parametros_manejo: { id: 'm1', numero: 1 },
      },
    });
  });

  it('sem versão publicada de algum tipo é linha inválida', () => {
    expect(versoesVigentesDasLinhas([{ id: 'c1', tipo: 'categorias', numero: 1 }]).ok).toBe(false);
  });
});

describe('ENG-037 · padrões da Máxima viram objetos do domínio', () => {
  it('forrageira vira parâmetros indexados pelo código; sem alturas, fica sem altura', () => {
    const resultado = forrageirasDasLinhas([BRAQUIARAO, { ...BRAQUIARAO, codigo: 'mombaca', altura_saida_cm: null }]);

    expect(resultado.ok && [...resultado.valor.keys()]).toEqual(['braquiarao', 'mombaca']);
    expect(resultado.ok && resultado.valor.get('mombaca')?.alturas).toBe('sem_altura');
    expect(resultado.ok && resultado.valor.get('braquiarao')?.alturas).toEqual({ entradaEmCm: 45, saidaEmCm: 25 });
  });

  it('diferimento acima da produção é linha inválida', () => {
    expect(forrageirasDasLinhas([{ ...BRAQUIARAO, diferimento_kg_ms_ha: 12000 }]).ok).toBe(false);
  });

  it('D-912 · D-916 · parâmetros de manejo com as faixas de lotação', () => {
    const resultado = manejoDaLinha({
      oferta_forragem_aguas: 0.05,
      oferta_forragem_seca: 0.05,
      consumo_pv: 0.025,
      relacao_limite_na_meta: 1,
      relacao_limite_atencao: 1.1,
      mes_inicio_aguas: 11,
      silagem_materia_seca: 0.33,
      silagem_produtividade_t_ha: 40,
    });

    expect(resultado.ok && resultado.valor.faixasDeLotacao).toEqual({ limiteDoVerde: 1, limiteDoAmarelo: 1.1 });
    expect(resultado.ok && resultado.valor.mesDeInicioDasAguas).toBe(11);
  });

  it('D-918 · tamanho máximo de lote por classe; classe faltando é linha inválida', () => {
    const linhas = [
      { classe: 'bezerros', maximo_cabecas: 240 },
      { classe: 'garrotes', maximo_cabecas: 120 },
      { classe: 'engorda', maximo_cabecas: 80 },
      { classe: 'bezerras', maximo_cabecas: 360 },
      { classe: 'novilhas_vacas', maximo_cabecas: 180 },
    ];

    expect(tamanhoMaximoDasLinhas(linhas)).toEqual({
      ok: true,
      valor: { bezerros: 240, garrotes: 120, engorda: 80, bezerras: 360, novilhas_vacas: 180 },
    });
    expect(tamanhoMaximoDasLinhas(linhas.slice(1)).ok).toBe(false);
  });

  it('curvas de ganho vêm na ordem da tabela; distribuição que não soma 1 é linha inválida', () => {
    const curva = (grupo: string, ordem: number): LinhaDaCurvaDeGanho => ({
      grupo,
      ganho_arrobas_ano: 6,
      peso_saida_kg: 525,
      ordem,
      fracao_jan: 0.16,
      fracao_fev: 0.18,
      fracao_mar: 0.15,
      fracao_abr: 0.09,
      fracao_mai: 0.06,
      fracao_jun: 0.05,
      fracao_jul: 0.02,
      fracao_ago: 0.01,
      fracao_set: 0,
      fracao_out: 0.04,
      fracao_nov: 0.09,
      fracao_dez: 0.15,
    });

    const resultado = curvasDeGanhoDasLinhas([curva('DP', 2), curva('RP', 1)]);

    expect(resultado.ok && resultado.valor.map(({ grupo }) => grupo)).toEqual(['RP', 'DP']);
    expect(resultado.ok && resultado.valor[0]?.curva.ganhoAnualPorCabeca).toBe(6);
    expect(curvasDeGanhoDasLinhas([{ ...curva('RP', 1), fracao_dez: 0.5 }]).ok).toBe(false);
  });

  it('D-906 · UA de referência das 18 categorias; categoria faltando é linha inválida', () => {
    const resultado = uaDeReferenciaDasLinhas(UA_DA_D906);

    expect(resultado.ok && resultado.valor.boi_terminacao).toBe(1.15);
    expect(uaDeReferenciaDasLinhas(UA_DA_D906.slice(1)).ok).toBe(false);
  });
});

describe('D-048 · ajuste local da fazenda', () => {
  it('fazenda sem ajuste não tem ajuste', () => {
    expect(ajusteDaFazendaDasLinhas([])).toEqual({ ok: true, valor: undefined });
  });

  it('as chaves do banco viram os campos do domínio com a justificativa', () => {
    expect(
      ajusteDaFazendaDasLinhas([
        { chave: 'consumo_pv', valor: 0.024, justificativa: 'Gado mais leve' },
        { chave: 'oferta_forragem_seca', valor: 0.04, justificativa: 'Gado mais leve' },
      ]),
    ).toEqual({
      ok: true,
      valor: { justificativa: 'Gado mais leve', valores: { consumoDoPesoVivo: 0.024, ofertaDeForragemNaSeca: 0.04 } },
    });
  });

  it('chave desconhecida é linha inválida', () => {
    expect(ajusteDaFazendaDasLinhas([{ chave: 'chuva', valor: 1, justificativa: 'x' }]).ok).toBe(false);
  });
});
