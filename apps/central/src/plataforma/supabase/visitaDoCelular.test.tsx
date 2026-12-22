import { esquemaDaLinhaDaVisita, esquemaDoPedidoDaVisita, roteiroParaGravar, type Database } from '@central/contratos';
import { paraInstante, sucesso } from '@central/dominio';
import { createClient } from '@supabase/supabase-js';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { criarLeitorDaGestaoSupabase } from './leitorDaGestaoSupabase.ts';
import { abrirComoPapel, CENTRAL_COMPLETA, CONSULTOR_DE_TESTE } from '../../app/cenarioDeTeste';

const AGORA = paraInstante(Date.parse('2026-12-02T15:00:00Z'));
const VERSAO = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const DO_ESCRITORIO = { item: 'Aguadas', resposta: 'atencao', observacao: 'Boia presa' };
const DO_CELULAR = { itemId: 'cocho-limpo', situacao: 'ok', fotoRef: null, em: '2026-12-02T12:00:00.000Z' };
const SEM_TEXTO = { ...DO_CELULAR, itemId: 'codigo-perdido', situacao: 'problema' };

const LINHA = {
  id: 'visita-celular',
  fazenda_id: 'fazenda-exemplo',
  versao: 3,
  consultor_id: CONSULTOR_DE_TESTE.usuarioId,
  dia: '2026-12-02',
  hora: '08:30',
  objetivo: 'Visita do celular',
  situacao: 'concluida',
  roteiro: [DO_ESCRITORIO, DO_CELULAR, SEM_TEXTO],
  km_inicial: 100,
  km_final: 180,
  checkin_em: '2026-12-02T12:00:00Z',
  checkout_em: '2026-12-02T15:00:00Z',
  relatorio: 'Cocho em ordem.',
  motivo: null,
};
const ILEGIVEL = { ...LINHA, id: 'visita-ilegivel', hora: '10:45', roteiro: [{ formato: 'desconhecido' }] };

const ITEM_PUBLICADO = {
  id: 'cocho-limpo',
  pergunta: 'Cocho limpo e sem sobra velha',
  tipo: 'Ok · Atenção · Problema',
  detalheDoTipo: '',
  marca: '',
  sugereAcao: 'nao',
  fotoObrigatoria: 'nao',
  recomendacaoLigada: '',
};
const ROTEIRO_PUBLICADO = {
  tipo: 'roteiro_visita',
  tiposDeResposta: [],
  secoes: [{ id: 'cocho', titulo: 'Cocho', itens: [ITEM_PUBLICADO] }],
};

const AVISO_NA_LISTA = 'Não foi possível abrir esta visita. Os dados estão guardados. Avise a Máxima.';

type Tabelas = Readonly<Record<string, unknown>>;

function leitorCom(visitas: ReadonlyArray<unknown>, outras: Tabelas = {}) {
  const tabelas: Tabelas = {
    visita: visitas,
    padrao_versao: [{ id: VERSAO, publicado_em: '2026-11-01T12:00:00Z', vigente_desde: '2026-11-01' }],
    padrao_documento: [{ padrao_versao_id: VERSAO, conteudo: ROTEIRO_PUBLICADO }],
    ...outras,
  };
  const cliente = createClient<Database, 'central'>('https://projeto.supabase.co', 'chave-publica-de-teste', {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (entrada) => {
        const endereco = new URL(entrada instanceof Request ? entrada.url : entrada.toString());
        const linhas = tabelas[endereco.pathname.split('/').at(-1) ?? ''];
        return Promise.resolve(
          linhas === undefined ? Response.json({ message: 'falhou' }, { status: 400 }) : Response.json(linhas),
        );
      },
    },
  });
  return criarLeitorDaGestaoSupabase(cliente, { agora: () => AGORA });
}

async function abrir(caminho: string, linhas: ReadonlyArray<unknown>) {
  const lidas = await leitorCom(linhas).lerVisitas({ inicio: '2026-11-30', fim: '2026-12-06' });
  if (!lidas.ok) throw new Error('a lista de visitas não abriu');
  abrirComoPapel('consultor', caminho, {
    flags: CENTRAL_COMPLETA,
    gestao: { visitas: lidas.valor.visitas, visitasIlegiveis: lidas.valor.ilegiveis },
    relatorioDaVisita: {
      ler: () => Promise.resolve(sucesso(null)),
      entregar: () => Promise.resolve(sucesso({ versao: 1, entregueEm: '2026-12-02T15:00:00Z' })),
    },
  });
}

describe('SAA-263 · a visita do celular lida pelo escritório', () => {
  it('lê os dois formatos e troca o código pela pergunta escrita', async () => {
    const lida = await leitorCom([LINHA]).lerVisita('visita-celular');
    const itens = lida.ok ? lida.valor?.roteiro.map(({ item, resposta }) => [item, resposta]) : lida;
    expect(itens).toEqual([
      ['Aguadas', 'atencao'],
      ['Cocho limpo e sem sobra velha', 'ok'],
      ['Pergunta sem texto no roteiro publicado', 'problema'],
    ]);
  });

  it('campo novo gravado por um servidor mais novo não fecha a visita nem apaga a pergunta', async () => {
    const roteiro = [{ ...DO_CELULAR, recebidoEm: '2026-12-02T12:00:05.000Z', medidas: [] }];
    const itens = [{ ...ITEM_PUBLICADO, medida: null }];
    const conteudo = { ...ROTEIRO_PUBLICADO, secoes: [{ id: 'cocho', titulo: 'Cocho', itens }] };
    const documentos = [{ padrao_versao_id: VERSAO, conteudo }];
    const lida = await leitorCom([{ ...LINHA, roteiro }], { padrao_documento: documentos }).lerVisita('v');
    expect(lida.ok && lida.valor?.roteiro.map(({ item }) => item)).toEqual(['Cocho limpo e sem sobra velha']);
  });

  it('mais de 80 respostas repetidas do celular ainda abrem', async () => {
    const lida = await leitorCom([{ ...LINHA, roteiro: Array.from({ length: 90 }, () => DO_CELULAR) }]).lerVisita('v');
    expect(lida.ok && lida.valor?.roteiro.length).toBe(1);
  });

  it('observação que juntou dois textos longos ainda abre', async () => {
    const observacao = 'a'.repeat(9000);
    const lida = await leitorCom([{ ...LINHA, roteiro: [{ ...DO_CELULAR, observacao }] }]).lerVisita('v');
    expect(lida.ok && lida.valor?.roteiro[0]?.observacao).toBe(observacao);
  });

  it('sem conseguir ler as perguntas, a visita pede nova tentativa e a lista continua', async () => {
    const leitor = leitorCom([LINHA], { padrao_documento: undefined });
    expect((await leitor.lerVisita('visita-celular')).ok).toBe(false);
    const lista = await leitor.lerVisitas({ inicio: '2026-12-01', fim: '2026-12-31' });
    expect(lista.ok && lista.valor.visitas.length).toBe(1);
  });

  it('salvar no escritório guarda a resposta do celular no formato em que ela chegou', () => {
    const lida = esquemaDaLinhaDaVisita.parse(LINHA);
    expect(roteiroParaGravar(lida.roteiro)).toEqual(LINHA.roteiro);
    const pedido = {
      chave: VERSAO,
      id: VERSAO,
      comando: { tipo: 'salvar_roteiro', roteiro: lida.roteiro.map((item) => ({ ...item, observacao: 'Limpar' })) },
    };
    const comando = esquemaDoPedidoDaVisita.parse(pedido).comando;
    if (comando.tipo !== 'salvar_roteiro') throw new Error('comando trocado');
    expect(roteiroParaGravar(comando.roteiro)).toEqual(
      LINHA.roteiro.map((item) => ({ ...item, observacao: 'Limpar' })),
    );
    expect(esquemaDaLinhaDaVisita.safeParse({ ...LINHA, roteiro: roteiroParaGravar(comando.roteiro) }).success).toBe(
      true,
    );
  });
});

describe('SAA-263 · a pergunta escrita nas telas', () => {
  it('o relatório mostra a pergunta e nunca o código', async () => {
    await abrir('/visitas/visita-celular/relatorio', [LINHA]);
    expect(await screen.findByText('Cocho limpo e sem sobra velha')).toBeTruthy();
    expect(screen.getByText('Aguadas')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/cocho-limpo|codigo-perdido/);
  });

  it('a visita em andamento mostra a pergunta e nunca o código', async () => {
    await abrir('/visitas/visita-celular', [{ ...LINHA, situacao: 'em_andamento', checkout_em: null }]);
    expect(await screen.findByText('Cocho limpo e sem sobra velha')).toBeTruthy();
    expect(screen.getByText('Pergunta sem texto no roteiro publicado')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/cocho-limpo|codigo-perdido/);
  });
});

describe('SAA-263 · uma visita ilegível não esconde as outras', () => {
  it.each(['/agenda', '/agenda/roteiro', '/meu-dia'])('%s mostra a visita boa e o aviso da outra', async (caminho) => {
    await abrir(caminho, [LINHA, ILEGIVEL]);
    expect(await screen.findByText('Visita do celular')).toBeTruthy();
    const aviso = (await screen.findByText(AVISO_NA_LISTA)).closest('[role="alert"]');
    if (!(aviso instanceof HTMLElement)) throw new Error('o aviso sumiu');
    expect(await within(aviso).findByText(/Fazenda Exemplo · qua 02\/12 · 10:45/)).toBeTruthy();
  });

  it('o link direto da visita ilegível diz por que ela não abriu', async () => {
    expect(await leitorCom([ILEGIVEL]).lerVisita(ILEGIVEL.id)).toEqual({
      ok: false,
      erro: { codigo: 'visita_ilegivel' },
    });
    await abrir('/visitas/visita-ilegivel', [ILEGIVEL]);
    const aviso = await screen.findByRole('alert');
    expect(aviso.textContent).toContain('Esta visita não abriu');
    expect(aviso.textContent).toContain('Os dados dela têm um formato que a tela não entende.');
    expect(screen.queryByText('O servidor não respondeu')).toBeNull();
  });

  it('a conta do mês avisa que uma visita ficou de fora', async () => {
    await abrir('/agenda', [LINHA, ILEGIVEL]);
    expect(await screen.findByText('1 visita do mês não abriu e ficou fora desta conta.')).toBeTruthy();
  });

  it('só com a visita ilegível, a semana não diz que está vazia', async () => {
    await abrir('/agenda/roteiro', [ILEGIVEL]);
    expect(await screen.findByText(AVISO_NA_LISTA)).toBeTruthy();
    expect(screen.queryByText('Nenhuma visita na semana')).toBeNull();
  });
});
