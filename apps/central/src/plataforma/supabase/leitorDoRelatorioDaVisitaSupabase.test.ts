import type { Database } from '@central/contratos';
import { falha, montarRelatorio, sucesso } from '@central/dominio';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { criarCanalDaGestaoSupabase } from './canalDaGestaoSupabase.ts';
import { base64DosBytes } from './canalDoRelatorioDaVisitaSupabase.ts';
import { entregasPorVisita, visitasQueFaltamEntregar } from './entregasDasVisitasSupabase.ts';
import { criarLeitorDoRelatorioDaVisitaSupabase } from './leitorDoRelatorioDaVisitaSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './nucleo/leitorDoUsuario.ts';

type Resposta = { readonly corpo: unknown; readonly status?: number };

function abrir(respostas: Readonly<Record<string, Resposta>>) {
  const pedidos: { readonly nome: string; readonly corpo: unknown }[] = [];
  const cliente = createClient<Database, 'central'>('https://projeto.supabase.co', 'chave-publica-de-teste', {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (entrada, opcoes) => {
        const pedido = new Request(entrada, opcoes);
        const nome = new URL(pedido.url).pathname.split('/').at(-1) ?? '';
        const texto = await pedido.text();
        pedidos.push({ nome, corpo: texto === '' ? null : JSON.parse(texto) });
        const { corpo, status = 200 } = respostas[nome] ?? { corpo: { message: 'não previsto' }, status: 500 };
        return Response.json(corpo, { status });
      },
    },
  });
  return {
    cliente,
    pedidos,
    leitor: criarLeitorDoRelatorioDaVisitaSupabase(cliente),
    canal: criarCanalDaGestaoSupabase(cliente),
  };
}

const SEM_FUNCAO = { corpo: { code: 'PGRST202', message: 'Could not find the function' }, status: 404 };
const ITEM = {
  id: 'cocho-limpo',
  pergunta: 'Cocho limpo',
  tipo: 'Número (cm) · alvo ≥ 30',
  detalheDoTipo: 'Número (cm) · alvo ≥ 30',
  marca: '',
  sugereAcao: 'nao',
  fotoObrigatoria: 'nao',
  recomendacaoLigada: '',
};
const ROTEIRO = {
  versaoId: 'versao-1',
  numero: 1,
  publicadoEm: '2026-11-01T12:00:00Z',
  vigenteDesde: '2026-11-01',
  conteudo: {
    tipo: 'roteiro_visita',
    tiposDeResposta: [],
    secoes: [{ id: 's', titulo: 'Cocho', itens: [ITEM] }],
  },
};
const VISITA = {
  id: 'visita-1',
  fazenda_id: 'fazenda-1',
  versao: 3,
  consultor_id: 'consultor',
  dia: '2026-12-02',
  hora: '08:30',
  objetivo: 'Mensal',
  situacao: 'concluida',
  roteiro: [
    {
      itemId: 'cocho-limpo',
      situacao: 'atencao',
      fotoRef: null,
      em: '2026-12-02T12:00:00.000Z',
      medidas: [{ pastoId: null, valor: 22.5 }],
    },
  ],
  roteiro_versao_id: 'versao-1',
  km_inicial: 100,
  km_final: 180,
  checkin_em: '2026-12-02T12:00:00Z',
  checkout_em: '2026-12-02T15:00:00Z',
  relatorio: 'Cocho em ordem.',
  motivo: null,
};
const FONTES = {
  visita: VISITA,
  relatorio: null,
  fotos: [],
  acoes: [],
  pastos: [],
  nomes: [{ usuarioId: 'consultor', nome: 'Renata Alves' }],
  ultimaEntregue: null,
  roteiros: [ROTEIRO],
  entregas: [],
};

describe('SAA-267 · as fontes do relatório lidas do servidor', () => {
  it('montam o relatório com a pergunta escrita e a medida', async () => {
    const { leitor } = abrir({ fontes_do_relatorio_da_visita: { corpo: FONTES } });
    const lido = await leitor.lerRelatorioDaVisita('visita-1');
    if (!lido.ok || lido.valor === null) throw new Error('as fontes não abriram');
    const montado = montarRelatorio({ ...lido.valor.fontes, hoje: '2026-12-03' });
    expect(montado.vimos).toMatchObject([
      { pergunta: 'Cocho limpo', situacao: 'atencao', medidas: [{ texto: '22,5 cm' }], alvo: 'Alvo: 30 cm ou mais' },
    ]);
    expect(montado.consultor).toBe('Renata Alves');
  });

  it('o preparo diz qual visita está aberta, e sem visita pede só a fazenda', async () => {
    const { leitor, pedidos } = abrir({ preparo_da_visita: SEM_FUNCAO });
    await leitor.lerPreparoDaVisita({ fazendaId: 'fazenda-1', visitaId: 'visita-1' });
    await leitor.lerPreparoDaVisita({ fazendaId: 'fazenda-1' });
    expect(pedidos.map(({ corpo }) => corpo)).toEqual([
      { p_fazenda_id: 'fazenda-1', p_visita_id: 'visita-1' },
      { p_fazenda_id: 'fazenda-1' },
    ]);
  });

  it('servidor sem a função nova é o servidor antigo; qualquer outra falha é falha', async () => {
    const antigo = abrir({ fontes_do_relatorio_da_visita: SEM_FUNCAO, preparo_da_visita: SEM_FUNCAO });
    expect(await antigo.leitor.lerRelatorioDaVisita('visita-1')).toEqual(sucesso(null));
    expect((await antigo.leitor.lerPreparoDaVisita({ fazendaId: 'fazenda-1' })).ok).toBe(false);
    const quebrado = abrir({ fontes_do_relatorio_da_visita: { corpo: { code: 'XX000' }, status: 500 } });
    expect(await quebrado.leitor.lerRelatorioDaVisita('visita-1')).toEqual(falha({ codigo: 'falha_no_servidor' }));
    const estranho = abrir({ fontes_do_relatorio_da_visita: { corpo: { visita: 'outra coisa' } } });
    expect(await estranho.leitor.lerRelatorioDaVisita('visita-1')).toEqual(falha({ codigo: 'falha_no_servidor' }));
  });
});

describe('SAA-267 · visitas sem relatório e entregas', () => {
  const visita = {
    visita_id: 'v1',
    fazenda_id: 'f1',
    consultor_id: 'c1',
    dia: '2026-12-01',
    relatorio_entregue_em: null,
  };

  it('usa o prazo da fazenda, depois o do padrão, depois 7 dias, e deixa de fora a entregue', () => {
    const visitas = [
      visita,
      { ...visita, visita_id: 'v2', fazenda_id: 'f2' },
      { ...visita, visita_id: 'v3', relatorio_entregue_em: '2026-12-02T12:00:00Z' },
    ];
    const ajustes = [{ fazenda_id: 'f2', chave: 'entrega.relatorio_dias', valor: 3 }];
    const prazos = (padrao: number | null) =>
      visitasQueFaltamEntregar({ ajustes, visitas }, padrao).map(({ visitaId, prazoEmDias }) => [
        visitaId,
        prazoEmDias,
      ]);
    expect(prazos(10)).toEqual([
      ['v1', 10],
      ['v2', 3],
    ]);
    expect(prazos(null)[0]).toEqual(['v1', 7]);
  });

  it('liga cada entrega à visita, a mais nova primeiro, também a gravada antes do relatório congelado', () => {
    const entrega = { entregue_em: '2026-12-02T12:00:00Z', arquivo_caminho: 'f1/e.pdf' };
    const lidas = entregasPorVisita({
      documentos: [{ id: 'd1', visita_id: 'v1' }],
      versoes: [
        { id: 'dv1', numero: 1, documento_id: 'd1' },
        { id: 'dv2', numero: 2, documento_id: 'd1' },
      ],
      entregas: [
        { ...entrega, id: 'e1', documento_versao_id: 'dv1' },
        { ...entrega, id: 'e2', documento_versao_id: 'dv2' },
        { ...entrega, id: 'de-outro-documento', documento_versao_id: 'dv9' },
      ],
    });
    expect(lidas.map(({ visitaId, versao, relatorio }) => [visitaId, versao, relatorio])).toEqual([
      ['v1', 2, null],
      ['v1', 1, null],
    ]);
  });
});

describe('SAA-267 · vínculos de quem abre o Meu dia', () => {
  it('uma leitura por qualquer fazenda traz os vínculos de todas', async () => {
    const { cliente } = abrir({
      usuario: { corpo: { ativo: true } },
      vinculo_fazenda: {
        corpo: ['f1', 'f2'].map((fazenda_id) => ({ fazenda_id, papel_vinculo: 'consultor_responsavel' })),
      },
      usuario_fazenda: { corpo: [] },
      equipe_maxima: { corpo: [{ papel: 'consultor' }] },
    });
    const lido = await criarLeitorDoUsuarioSupabase(cliente).lerUsuarioNaFazenda('consultor', 'f1');
    expect(lido.ok && lido.valor.vinculos.map(({ fazendaId }) => fazendaId)).toEqual(['f1', 'f2']);
  });
});

describe('SAA-267 · o que o relatório envia ao servidor', () => {
  const CHAVE = { fazendaId: 'fazenda-1', visitaId: 'visita-1' };

  it('a prévia pede só a prévia e devolve o PDF inteiro', async () => {
    const pdf = Uint8Array.from({ length: 20_000 }, (_, posicao) => posicao % 256);
    const devolvida = { modo: 'previa', pdfEmBase64: base64DosBytes(pdf) };
    const { canal, pedidos } = abrir({ 'entregar-documento': { corpo: { ok: true, ['dados']: devolvida } } });
    const previa = await canal.verPreviaDoRelatorio?.(CHAVE);
    expect(previa?.ok === true && [...previa.valor]).toEqual([...pdf]);
    expect(pedidos).toEqual([
      {
        nome: 'entregar-documento',
        corpo: { ...CHAVE, tipo: 'relatorio_visita', modo: 'previa', entregaId: null, comentario: null },
      },
    ]);
  });

  it('a recusa do servidor chega com o motivo, e a de papel vira sem permissão', async () => {
    const recusa = (codigo: string) => ({
      'entregar-documento': {
        corpo: { ok: false, erros: [{ codigo }] },
        status: 422,
      },
    });
    const entregar = (codigo: string) =>
      abrir(recusa(codigo)).canal.entregarRelatorioDaVisita?.({ ...CHAVE, entregaId: 'e1' });
    expect(await entregar('resumo_obrigatorio')).toEqual(falha({ codigo: 'recusado', motivo: 'resumo_obrigatorio' }));
    expect(await entregar('nao_e_o_responsavel')).toEqual(falha({ codigo: 'sem_permissao' }));
  });

  it('a entrega leva o que foi conferido, e a recusa por mudança chega com o motivo', async () => {
    const { canal, pedidos } = abrir({
      'entregar-documento': { corpo: { ok: false, erros: [{ codigo: 'relatorio_mudou' }] }, status: 409 },
    });
    const pedido = { ...CHAVE, entregaId: 'e1', conferido: 'a:b' };
    expect(await canal.entregarRelatorioDaVisita?.(pedido)).toEqual(
      falha({ codigo: 'recusado', motivo: 'relatorio_mudou' }),
    );
    expect(pedidos[0]?.corpo).toEqual({ ...pedido, tipo: 'relatorio_visita', modo: 'entrega', comentario: null });
  });

  it('a foto reduzida vai em base64', async () => {
    const { canal, pedidos } = abrir({ 'guardar-foto-do-relatorio': { corpo: { ok: true, ['dados']: {} } } });
    const jpeg = new Uint8Array([255, 216, 255]);
    await canal.guardarFotoDoRelatorio?.({ ...CHAVE, fotoId: 'foto-1', largura: 1200, altura: 900, jpeg });
    expect(pedidos[0]?.corpo).toEqual({ ...CHAVE, fotoId: 'foto-1', largura: 1200, altura: 900, jpegBase64: '/9j/' });
  });
});
