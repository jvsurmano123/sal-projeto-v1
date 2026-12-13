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
import { CENARIO_DO_REBANHO_DA_EPOCA } from '@central/dominio/testes';
import { desviosDosLotes, linhaDo, type Evento } from './relatorioDoHistoricoSupabase.ts';

const EVENTO: Evento = {
  id: 'e1',
  dia_fato: '2026-11-10',
  registrado_em: '2026-11-10T10:00:00Z',
  autor_id: 'u1',
  situacao: 'aceito',
  payload: {
    loteId: 'ce500000-0000-4000-8000-000000000002',
    cochoId: 'ce500000-0000-4000-8000-000000000001',
    suplementoId: 'ce500000-0000-4000-8000-000000000003',
    sacos: 9,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: {
      cochoRuim: false,
      reservatorio: null,
      observacao: null,
      local: { latitude: -15.6, longitude: -56.1, precisaoEmMetros: 5 },
    },
  },
};

const CADASTRO: Cadastro = {
  fazenda: 'Fazenda de Teste',
  nomes: new Map([['u1', 'Ana']]),
  cochos: new Map([['ce500000-0000-4000-8000-000000000001', 'pasto-1']]),
  pastos: new Map([['pasto-1', { nome: 'Pasto 01', retiroId: 'retiro-1' }]]),
  retiros: new Map([['retiro-1', 'Sede']]),
  lotes: new Map([
    [
      'ce500000-0000-4000-8000-000000000002',
      { nome: 'Lote 01', cabecas: 10, situacao: 'ativo', criadoEm: '2025-01-01T12:00:00Z' },
    ],
  ]),
  pesoDoSacoKg: 25,
  suplementos: new Map([['ce500000-0000-4000-8000-000000000003', { metaG: 1000, pesoKg: 30 }]]),
};

function textoDoSuplemento(evento: Evento): string {
  const payload = evento.payload;
  if (typeof payload !== 'object' || payload === null || !('suplementoId' in payload)) return '';
  const valor: unknown = Reflect.get(payload, 'suplementoId');
  return typeof valor === 'string' ? valor : '';
}

Deno.test('E16.2 · o servidor calcula o desvio por lote pela fórmula do app atual', async (t) => {
  await t.step('a linha do abastecimento traz GPS e meta × real em sacos', () => {
    const linha = linhaDo(EVENTO, CADASTRO);
    assert.equal(linha.latitude, -15.6);
    assert.equal(linha.longitude, -56.1);
    assert.equal(linha.esperadoSacos, 1);
    assert.equal(linha.realizadoSacos, 9);
    assert.equal(linha.desvioSacos?.texto, '+800.0%');
  });

  await t.step('o lote converte os sacos em g/cab/dia e aplica o mesmo desvio', () => {
    const linhas = [linhaDo(EVENTO, CADASTRO)];
    const desvios = desviosDosLotes({
      eventos: [EVENTO],
      eventosDoRebanho: [],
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
    assert.equal(desvio.esperadoG, 1000);
    assert.equal(desvio.realizadoG, 900);
    assert.equal(desvio.desvio.texto, '-10.0%');
  });

  await t.step('o mesmo cenário de eventos passa pelo servidor com o desvio do domínio', () => {
    const loteId = CENARIO_DO_REBANHO_DA_EPOCA.lote.id;
    const evento: Evento = {
      ...EVENTO,
      payload: {
        loteId,
        cochoId: 'ce500000-0000-4000-8000-000000000001',
        suplementoId: 'ce500000-0000-4000-8000-000000000003',
        sacos: 20,
        instrucaoSacos: 1,
        modo: 'hoje',
        detalhes: {
          cochoRuim: false,
          reservatorio: null,
          observacao: null,
          local: null,
        },
      },
    };
    const cadastro = {
      ...CADASTRO,
      lotes: new Map([
        [
          loteId,
          {
            nome: 'Lote 01',
            cabecas: CENARIO_DO_REBANHO_DA_EPOCA.lote.cabecasAtuais,
            situacao: 'ativo',
            criadoEm: CENARIO_DO_REBANHO_DA_EPOCA.lote.criadoEm ?? null,
          },
        ],
      ]),
      suplementos: new Map([[textoDoSuplemento(evento), { metaG: CENARIO_DO_REBANHO_DA_EPOCA.metaG, pesoKg: 25 }]]),
    };
    const desvios = desviosDosLotes({
      eventos: [evento],
      eventosDoRebanho: CENARIO_DO_REBANHO_DA_EPOCA.eventos,
      linhas: [linhaDo(evento, cadastro)],
      cadastro,
      inicio: CENARIO_DO_REBANHO_DA_EPOCA.inicio,
      fim: CENARIO_DO_REBANHO_DA_EPOCA.fim,
    });
    const desvio = desvios[0];
    if (desvio === undefined) throw new Error('sem desvio do lote');
    assert.equal(desvio.esperadoG, CENARIO_DO_REBANHO_DA_EPOCA.metaG);
    assert.equal(desvio.realizadoG, 161.29032258064515);
    assert.equal(desvio.desvio.percentual, -46.2);
    assert.equal(desvio.desvio.texto, '-46.2%');
  });

  await t.step('a morte no meio do período entra no animal-dia e muda o desvio', () => {
    const morte = {
      id: 'morte-1',
      tipo: 'morte',
      diaFato: '2026-11-10',
      payload: { loteId: 'ce500000-0000-4000-8000-000000000002', cabecas: 2 },
    };
    const linhas = [linhaDo(EVENTO, CADASTRO)];
    const desvios = desviosDosLotes({
      eventos: [EVENTO],
      eventosDoRebanho: [morte],
      linhas,
      cadastro: CADASTRO,
      inicio: '2026-11-01',
      fim: '2026-11-30',
    });
    const desvio = desvios[0];
    if (desvio === undefined) throw new Error('sem desvio do lote');
    assert.equal(desvio.esperadoG, 1000);
    assert.equal(desvio.realizadoG, 843.75);
    assert.equal(desvio.desvio.percentual, -15.6);
  });
});
