import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import {
  FAZENDA_DO_RELATORIO,
  fontesNoBanco,
  relatorioNoPdf,
  respostaDoCelular,
  ROTEIRO_NO_BANCO,
  VISITA_DO_RELATORIO,
  VISITA_NO_BANCO,
} from '../testes/relatorioMontadoDeTeste.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDasFontesDoRelatorioSupabase } from './fontesDoRelatorioDaVisitaSupabase.ts';
import { criarRepositorioDasVisitasSupabase } from './repositoriosDaGestaoSupabase.ts';

const CHAVE = { fazendaId: FAZENDA_DO_RELATORIO, visitaId: VISITA_DO_RELATORIO };
const OUTRA = '0190f3a2-7c4e-7a10-9b1d-0000000000d2';
const FAZENDA = {
  nome: 'Fazenda Exemplo',
  municipio: 'Cuiabá',
  uf: 'MT',
  fuso: 'America/Cuiaba',
  cliente: { nome: 'Agropecuária Exemplo' },
};
const ROTEIRO = [
  { item: 'Aguadas', resposta: 'ok', observacao: '' },
  respostaDoCelular('cocho-limpo', 'atencao', { fotoRef: 'foto-1' }),
  respostaDoCelular('codigo-perdido', 'atencao', { fotoRef: 'foto-1' }),
];

function cliente(url: string) {
  return criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
}

function respostas(troca: object = {}, fontes: object = {}) {
  const visita = { ...VISITA_NO_BANCO, roteiro_versao_id: null, roteiro: ROTEIRO, ...troca };
  return {
    fazenda: () => Response.json(FAZENDA),
    'rpc/fontes_do_relatorio_da_visita': () => Response.json(fontesNoBanco({ visita, ...fontes })),
  };
}

async function lerPerguntas(rotas: ReturnType<typeof respostas>): Promise<ReadonlyArray<string>> {
  let perguntas: ReadonlyArray<string> = [];
  await comPostgrestFalso(rotas, async (url) => {
    const lidas = await criarLeitorDasFontesDoRelatorioSupabase(cliente(url)).lerFontes(CHAVE);
    assert.ok(lidas !== undefined);
    perguntas = lidas.lido.fontes.visita.roteiro.map(({ item }) => item);
  });
  return perguntas;
}

Deno.test('SAA-263 · T-105 · a visita respondida no celular chega com a pergunta escrita', async () => {
  const perguntas = await lerPerguntas(respostas());

  assert.deepEqual(perguntas, ['Aguadas', 'Cocho limpo e coberto', 'Pergunta sem texto no roteiro publicado']);
});

Deno.test('SAA-267 · a pergunta que saiu do roteiro vem escrita da versão antiga', async () => {
  const [cocho] = ROTEIRO_NO_BANCO.conteudo.secoes;
  const novo = {
    ...ROTEIRO_NO_BANCO,
    versaoId: OUTRA,
    numero: 2,
    publicadoEm: '2026-12-01T12:00:00Z',
    vigenteDesde: '2026-12-01',
    conteudo: { ...ROTEIRO_NO_BANCO.conteudo, secoes: [{ ...cocho, itens: cocho?.itens.slice(1) }] },
  };
  const perguntas = await lerPerguntas(respostas({ roteiro_versao_id: OUTRA }, { roteiros: [ROTEIRO_NO_BANCO, novo] }));

  assert.ok(perguntas.includes('Cocho limpo e coberto'));
});

Deno.test('SAA-263 · visita agendada e respondida no celular não leva ao PDF o item que ficou vazio', () => {
  const vazio = { item: 'Cercas da divisa', resposta: null, observacao: '' };
  const visita = { ...VISITA_NO_BANCO, roteiro: [vazio, ...ROTEIRO] };
  const { vimos, semProblema } = relatorioNoPdf(fontesNoBanco({ visita })).relatorio;

  const perguntas = [...vimos, ...semProblema].map(({ pergunta }) => pergunta);
  assert.equal(perguntas.length, ROTEIRO.length);
  assert.ok(!perguntas.includes(vazio.item));
});

Deno.test('SAA-263 · sem ler as fontes, ou com o roteiro fora do formato, o relatório não sai errado', async () => {
  const falhou = () => Response.json({ code: 'XX000', message: 'defeito' }, { status: 400 });
  const casos = [
    { ...respostas(), 'rpc/fontes_do_relatorio_da_visita': falhou },
    respostas({ roteiro_versao_id: OUTRA }, { roteiros: [{ versaoId: OUTRA }] }),
  ];
  for (const rotas of casos) {
    await comPostgrestFalso(rotas, async (url) => {
      await assert.rejects(criarLeitorDasFontesDoRelatorioSupabase(cliente(url)).lerFontes(CHAVE));
    });
  }
});

Deno.test('SAA-267 · a visita que não existe ou é de outra fazenda não devolve fontes', async () => {
  const semVisita = { ...respostas(), 'rpc/fontes_do_relatorio_da_visita': () => Response.json(null) };
  for (const rotas of [semVisita, respostas({ fazenda_id: OUTRA })]) {
    await comPostgrestFalso(rotas, async (url) => {
      const lidas = await criarLeitorDasFontesDoRelatorioSupabase(cliente(url)).lerFontes(CHAVE);
      assert.equal(lidas, undefined);
    });
  }
});

Deno.test('SAA-263 · salvar o relatório no escritório preserva o que o celular gravou', async () => {
  const visita = { ...VISITA_NO_BANCO, roteiro: ROTEIRO };
  const rotas = { visita: () => Response.json([visita]), 'rpc/guardar_visita': () => Response.json(null) };
  await comPostgrestFalso(rotas, async (url, pedidos) => {
    const repositorio = criarRepositorioDasVisitasSupabase(cliente(url));
    const lida = await repositorio.ler(VISITA_DO_RELATORIO);
    assert.ok(lida.ok && lida.valor !== null);
    const comando = { tipo: 'salvar_relatorio', relatorio: 'Revisto' };
    await repositorio.guardar({
      chave: OUTRA,
      autorId: OUTRA,
      versaoEsperada: 6,
      comando,
      registro: { ...lida.valor, relatorio: 'Revisto' },
    });
    const corpo = pedidos.find(({ caminho }) => caminho === 'rpc/guardar_visita')?.corpo;
    assert.ok(typeof corpo === 'object' && corpo !== null && 'p_linha' in corpo && 'p_conteudo' in corpo);
    assert.deepEqual(corpo.p_linha, { ...visita, relatorio: 'Revisto' });
    assert.deepEqual(corpo.p_conteudo, comando);
  });
});
