import assert from 'node:assert/strict';
import { textosDasPaginas } from '../testes/textoDoPdf.ts';
import { gerarPdfDoHistorico } from './pdf-da-entrega/relatorioDoHistorico.ts';
import { consultaDeAutores, nomesDaConsulta } from './relatorioDoHistoricoSupabase.ts';

Deno.test('E16 · relatório sem evento nenhum', async (t) => {
  await t.step('sem autores, a consulta de usuario não é feita (nada de uuid vazio)', () => {
    assert.equal(consultaDeAutores([]), null);
    assert.deepEqual(consultaDeAutores(['a']), ['a']);
  });

  await t.step('erro na consulta de usuario derruba o cadastro em vez de sair sem nomes', () => {
    assert.equal(nomesDaConsulta(['a'], { data: null, error: { message: 'sem rede' } }), null);
    assert.deepEqual(nomesDaConsulta(null, { data: null, error: { message: 'nem consultou' } }), new Map());
    assert.deepEqual(
      nomesDaConsulta(['a'], { data: [{ id: 'a', nome: 'Ana' }], error: null }),
      new Map([['a', 'Ana']]),
    );
  });

  await t.step('o gerador com zero eventos devolve o PDF "Nenhum registro no período"', async () => {
    const pdf = await gerarPdfDoHistorico({
      fazenda: 'Fazenda de Teste',
      saida: 'auditoria',
      inicio: '2026-11-01',
      fim: '2026-11-30',
      geradoEm: new Date('2026-12-03T12:00:00Z'),
      linhas: [],
    });
    const textos = (await textosDasPaginas(pdf)).flat().join(' ');
    assert.ok(textos.includes('Nenhum registro no período'));
  });
});

import type { Cadastro } from './cadastroDoRelatorio.ts';
import { desviosDosLotes, linhaDo, type Evento } from './relatorioDoHistoricoSupabase.ts';

const EVENTO: Evento = {
  id: 'e1',
  dia_fato: '2026-11-10',
  registrado_em: '2026-11-10T10:00:00Z',
  autor_id: 'u1',
  situacao: 'aceito',
  payload: {
    loteId: 'lote-1',
    cochoId: 'cocho-1',
    sacos: 324,
    sacosDaInstrucao: 360,
    detalhes: { local: { latitude: -15.6, longitude: -56.1, precisaoEmMetros: 5 } },
  },
};

const CADASTRO: Cadastro = {
  fazenda: 'Fazenda de Teste',
  nomes: new Map([['u1', 'Ana']]),
  cochos: new Map([['cocho-1', 'pasto-1']]),
  pastos: new Map([['pasto-1', { nome: 'Pasto 01', retiroId: 'retiro-1' }]]),
  retiros: new Map([['retiro-1', 'Sede']]),
  lotes: new Map([['lote-1', { nome: 'Lote 01', cabecas: 10 }]]),
  pesoDoSacoKg: 25,
};

Deno.test('E16.2 · o servidor calcula o desvio por lote pela fórmula do app atual', async (t) => {
  await t.step('a linha do abastecimento traz GPS e meta × real em sacos', () => {
    const linha = linhaDo(EVENTO, CADASTRO);
    assert.equal(linha.latitude, -15.6);
    assert.equal(linha.longitude, -56.1);
    assert.equal(linha.esperadoSacos, 360);
    assert.equal(linha.realizadoSacos, 324);
    assert.equal(linha.desvioSacos?.texto, '-10.0%');
  });

  await t.step('o lote converte os sacos em g/cab/dia e aplica o mesmo desvio', () => {
    const linhas = [linhaDo(EVENTO, CADASTRO)];
    const desvios = desviosDosLotes({
      eventos: [EVENTO],
      linhas,
      cadastro: CADASTRO,
      inicio: '2026-11-01',
      fim: '2026-11-30',
    });
    assert.equal(desvios.length, 1);
    const desvio = desvios[0];
    if (desvio === undefined) throw new Error('sem desvio do lote');
    assert.equal(desvio.lote, 'Lote 01');
    assert.equal(desvio.cabecas, 10);
    assert.equal(desvio.dias, 30);
    assert.equal(desvio.esperadoG, 30000);
    assert.equal(desvio.realizadoG, 27000);
    assert.equal(desvio.desvio.texto, '-10.0%');
  });
});
