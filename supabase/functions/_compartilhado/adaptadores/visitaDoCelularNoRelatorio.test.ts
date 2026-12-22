import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { textosDasPaginas } from '../testes/textoDoPdf.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDaVisitaParaEntregaSupabase } from './leitorDaVisitaParaEntregaSupabase.ts';
import { gerarPdfDoRelatorioDaVisita } from './pdf-da-entrega/relatorioDaVisita.ts';
import { criarRepositorioDasVisitasSupabase } from './repositoriosDaGestaoSupabase.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const DO_CELULAR = { itemId: 'cocho-limpo', situacao: 'atencao', fotoRef: 'foto-1', em: '2026-12-04T13:00:00.000Z' };
const VISITA = {
  id: ID,
  fazenda_id: ID,
  versao: 6,
  consultor_id: ID,
  dia: '2026-12-04',
  hora: '08:30',
  objetivo: 'Visita técnica',
  situacao: 'concluida',
  roteiro: [
    { item: 'Aguadas', resposta: 'ok', observacao: '' },
    DO_CELULAR,
    { ...DO_CELULAR, itemId: 'codigo-perdido' },
  ],
  km_inicial: 100,
  km_final: 180,
  checkin_em: '2026-12-04T12:30:00Z',
  checkout_em: '2026-12-04T19:45:00Z',
  relatorio: 'Cocho do Buriti precisa de reparo.',
  motivo: null,
};
const FAZENDA = {
  nome: 'Fazenda Exemplo',
  municipio: 'Cuiabá',
  uf: 'MT',
  fuso: 'America/Cuiaba',
  cliente: { nome: 'Agropecuária Exemplo' },
};
const ITEM = {
  id: 'cocho-limpo',
  pergunta: 'Cocho limpo e coberto',
  tipo: 'Ok · Atenção · Problema',
  detalheDoTipo: '',
  marca: '',
  sugereAcao: 'nao',
  fotoObrigatoria: 'nao',
  recomendacaoLigada: '',
};
const CONTEUDO = {
  tipo: 'roteiro_visita',
  tiposDeResposta: [],
  secoes: [{ id: 'cocho', titulo: 'Cocho', itens: [ITEM] }],
};
const RESPOSTAS = {
  visita: () => Response.json([VISITA]),
  fazenda: () => Response.json(FAZENDA),
  usuario: () => Response.json({ nome: 'Consultora de Teste' }),
  padrao_versao: () => Response.json([{ id: ID, publicado_em: '2026-11-01T12:00:00Z', vigente_desde: '2026-11-01' }]),
  padrao_documento: () => Response.json([{ padrao_versao_id: ID, conteudo: CONTEUDO }]),
};

function cliente(url: string) {
  return criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
}

Deno.test('SAA-263 · T-105 · a visita respondida no celular gera o PDF com a pergunta escrita', async () => {
  await comPostgrestFalso(RESPOSTAS, async (url) => {
    const lida = await criarLeitorDaVisitaParaEntregaSupabase(cliente(url)).lerVisita({ fazendaId: ID, visitaId: ID });
    assert.ok(lida?.situacao === 'concluida');
    const { visita } = lida;
    const pdf = await gerarPdfDoRelatorioDaVisita({ visita, numero: 1, geradoEm: visita.checkoutEm, comentario: null });
    const texto = (await textosDasPaginas(pdf)).flat().join(' ');
    for (const trecho of ['Cocho limpo e coberto', 'Aguadas', 'Pergunta sem texto', '1 ok · 2 em atenção']) {
      assert.ok(texto.includes(trecho), `falta no PDF: ${trecho}`);
    }
    assert.doesNotMatch(texto, /cocho-limpo|codigo-perdido/);
  });
});

Deno.test('SAA-263 · visita agendada e respondida no celular não leva ao PDF o item que ficou vazio', async () => {
  const vazio = { item: 'Cercas da divisa', resposta: null, observacao: '' };
  const agendada = { ...VISITA, roteiro: [vazio, ...VISITA.roteiro] };
  await comPostgrestFalso({ ...RESPOSTAS, visita: () => Response.json([agendada]) }, async (url) => {
    const lida = await criarLeitorDaVisitaParaEntregaSupabase(cliente(url)).lerVisita({ fazendaId: ID, visitaId: ID });
    assert.ok(lida?.situacao === 'concluida');
    const itens = lida.visita.roteiro.map(({ item }) => item);
    assert.equal(itens.length, VISITA.roteiro.length);
    assert.ok(!itens.includes(vazio.item));
  });
});

Deno.test('SAA-263 · sem ler o roteiro publicado, o PDF não sai com a pergunta errada', async () => {
  const falhou = () => Response.json({ code: 'XX000', message: 'defeito' }, { status: 400 });
  await comPostgrestFalso({ ...RESPOSTAS, padrao_documento: falhou }, async (url) => {
    const leitor = criarLeitorDaVisitaParaEntregaSupabase(cliente(url));
    await assert.rejects(leitor.lerVisita({ fazendaId: ID, visitaId: ID }));
  });
});

Deno.test('SAA-263 · salvar o relatório no escritório preserva o que o celular gravou', async () => {
  const respostas = { ...RESPOSTAS, 'rpc/guardar_visita': () => Response.json(null) };
  await comPostgrestFalso(respostas, async (url, pedidos) => {
    const repositorio = criarRepositorioDasVisitasSupabase(cliente(url));
    const lida = await repositorio.ler(ID);
    assert.ok(lida.ok && lida.valor !== null);
    await repositorio.guardar({
      chave: ID,
      autorId: ID,
      versaoEsperada: 6,
      comando: { tipo: 'salvar_relatorio', relatorio: 'Revisto' },
      registro: { ...lida.valor, relatorio: 'Revisto' },
    });
    const corpo = pedidos.find(({ caminho }) => caminho === 'rpc/guardar_visita')?.corpo;
    assert.ok(typeof corpo === 'object' && corpo !== null && 'p_linha' in corpo);
    assert.deepEqual(corpo.p_linha, { ...VISITA, relatorio: 'Revisto' });
  });
});
