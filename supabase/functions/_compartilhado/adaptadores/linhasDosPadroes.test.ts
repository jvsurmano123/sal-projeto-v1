import assert from 'node:assert/strict';
import {
  ajusteDaFazendaDasLinhas,
  forrageirasDasLinhas,
  manejoDaLinha,
  tamanhoMaximoDasLinhas,
  uaDeReferenciaDasLinhas,
  versoesVigentesDasLinhas,
  type LinhaDaCategoria,
  type LinhaDaForrageira,
} from './linhasDosPadroes.ts';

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

Deno.test('D-047 · a versão vigente de cada padrão é a publicada de maior número', async (t) => {
  await t.step('escolhe a maior versão de cada tipo', () => {
    assert.deepEqual(
      versoesVigentesDasLinhas([
        { id: 'c1', tipo: 'categorias', numero: 1 },
        { id: 'f1', tipo: 'forrageiras', numero: 1 },
        { id: 'f2', tipo: 'forrageiras', numero: 2 },
        { id: 'm1', tipo: 'parametros_manejo', numero: 1 },
      ]),
      {
        ok: true,
        valor: {
          categorias: { id: 'c1', numero: 1 },
          forrageiras: { id: 'f2', numero: 2 },
          parametros_manejo: { id: 'm1', numero: 1 },
        },
      },
    );
  });

  await t.step('sem versão publicada de algum tipo é linha inválida', () => {
    assert.equal(versoesVigentesDasLinhas([{ id: 'c1', tipo: 'categorias', numero: 1 }]).ok, false);
  });
});

Deno.test('ENG-037 · padrões da Máxima viram objetos do domínio', async (t) => {
  await t.step('forrageira vira parâmetros indexados pelo código; sem alturas, fica sem altura', () => {
    const resultado = forrageirasDasLinhas([BRAQUIARAO, { ...BRAQUIARAO, codigo: 'mombaca', altura_saida_cm: null }]);

    assert.deepEqual(resultado.ok && [...resultado.valor.keys()], ['braquiarao', 'mombaca']);
    assert.equal(resultado.ok && resultado.valor.get('mombaca')?.alturas, 'sem_altura');
    assert.deepEqual(resultado.ok && resultado.valor.get('braquiarao')?.alturas, { entradaEmCm: 45, saidaEmCm: 25 });
  });

  await t.step('diferimento acima da produção é linha inválida', () => {
    assert.equal(forrageirasDasLinhas([{ ...BRAQUIARAO, diferimento_kg_ms_ha: 12000 }]).ok, false);
  });

  await t.step('D-912 · D-916 · parâmetros de manejo com as faixas de lotação', () => {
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

    assert.deepEqual(resultado.ok && resultado.valor.faixasDeLotacao, { limiteDoVerde: 1, limiteDoAmarelo: 1.1 });
    assert.equal(resultado.ok && resultado.valor.mesDeInicioDasAguas, 11);
  });

  await t.step('D-918 · tamanho máximo de lote por classe; classe faltando é linha inválida', () => {
    const linhas = [
      { classe: 'bezerros', maximo_cabecas: 240 },
      { classe: 'garrotes', maximo_cabecas: 120 },
      { classe: 'engorda', maximo_cabecas: 80 },
      { classe: 'bezerras', maximo_cabecas: 360 },
      { classe: 'novilhas_vacas', maximo_cabecas: 180 },
    ];

    assert.deepEqual(tamanhoMaximoDasLinhas(linhas), {
      ok: true,
      valor: { bezerros: 240, garrotes: 120, engorda: 80, bezerras: 360, novilhas_vacas: 180 },
    });
    assert.equal(tamanhoMaximoDasLinhas(linhas.slice(1)).ok, false);
  });

  await t.step('D-906 · UA de referência das 18 categorias; categoria faltando é linha inválida', () => {
    const resultado = uaDeReferenciaDasLinhas(UA_DA_D906);

    assert.equal(resultado.ok && resultado.valor.boi_terminacao, 1.15);
    assert.equal(uaDeReferenciaDasLinhas(UA_DA_D906.slice(1)).ok, false);
  });
});

Deno.test('D-048 · ajuste local da fazenda', async (t) => {
  await t.step('fazenda sem ajuste não tem ajuste', () => {
    assert.deepEqual(ajusteDaFazendaDasLinhas([]), { ok: true, valor: undefined });
  });

  await t.step('as chaves do banco viram os campos do domínio com a justificativa', () => {
    assert.deepEqual(
      ajusteDaFazendaDasLinhas([
        { chave: 'consumo_pv', valor: 0.024, justificativa: 'Gado mais leve' },
        { chave: 'oferta_forragem_seca', valor: 0.04, justificativa: 'Gado mais leve' },
      ]),
      {
        ok: true,
        valor: { justificativa: 'Gado mais leve', valores: { consumoDoPesoVivo: 0.024, ofertaDeForragemNaSeca: 0.04 } },
      },
    );
  });

  await t.step('chave desconhecida é linha inválida', () => {
    assert.equal(ajusteDaFazendaDasLinhas([{ chave: 'chuva', valor: 1, justificativa: 'x' }]).ok, false);
  });
});
