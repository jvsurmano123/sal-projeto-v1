import {
  esquemaDaEntregaDaVisita,
  esquemaDaLinhaDoRelatorioDaVisita,
  esquemaDasFontesDoRelatorio,
  esquemaDeGuardarFotoDoRelatorio,
  esquemaDoPedidoDoRelatorioDaVisita,
  esquemaDoPreparoDaVisita,
  linhaDoRelatorioDaVisita,
  TAMANHO_DA_FOTO_DO_RELATORIO_EM_BASE64,
} from '@central/contratos';
import { congelarRelatorio, montarPreparo, montarRelatorio } from '@central/dominio';
import { describe, expect, it } from 'vitest';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const EM = '2026-12-21T12:00:00Z';
const PUBLICADO = {
  versaoId: 'versao-1',
  numero: 1,
  publicadoEm: '2026-11-01T12:00:00Z',
  vigenteDesde: '2026-11-01',
  conteudo: {
    tipo: 'roteiro_visita',
    tiposDeResposta: [],
    secoes: [
      {
        id: 'pasto',
        titulo: 'Pasto',
        itens: [
          {
            id: 'altura-pasto',
            pergunta: 'Altura do pasto',
            tipo: 'Número (cm) · por pasto',
            detalheDoTipo: 'Número (cm) · por pasto',
            marca: '',
            sugereAcao: 'nao',
            fotoObrigatoria: 'nao',
            recomendacaoLigada: '',
          },
        ],
      },
    ],
  },
};
const RESPOSTA = {
  itemId: 'altura-pasto',
  situacao: 'atencao',
  fotoRef: null,
  em: EM,
  medidas: [{ pastoId: 'p7', valor: 19 }],
};
const RELATORIO = {
  visita_id: 'v2',
  fazenda_id: 'f1',
  versao: 2,
  resumo: 'Cerca caída.',
  fotos: [{ fotoId: 'foto-1', vai: false }],
  atualizado_por: 'c1',
  atualizado_em: EM,
};
const FONTES = {
  visita: {
    id: 'v2',
    fazenda_id: 'f1',
    versao: 1,
    consultor_id: 'c1',
    dia: '2026-12-21',
    hora: '08:00',
    objetivo: 'Mensal',
    situacao: 'concluida',
    roteiro: [RESPOSTA],
    km_inicial: null,
    km_final: null,
    checkin_em: EM,
    checkout_em: '2026-12-21T15:00:00Z',
    relatorio: '',
    motivo: null,
    roteiro_versao_id: null,
  },
  relatorio: RELATORIO,
  fotos: [{ id: 'foto-1', eventoId: 'e1', tipoDoEvento: 'roteiro_item', itemId: 'altura-pasto', caminho: 'f1/1.jpg' }],
  acoes: [],
  pastos: [{ id: 'p7', nome: 'Pasto 7' }],
  nomes: [{ usuarioId: 'c1', nome: 'Consultora de Teste' }],
  ultimaEntregue: null,
  roteiros: [PUBLICADO],
  entregas: [],
};

describe('SAA-267 · fontes do relatório lidas do banco', () => {
  const lidas = esquemaDasFontesDoRelatorio.parse(FONTES);
  const montado = montarRelatorio({ ...lidas.fontes, hoje: '2026-12-21' });

  it('viram o relatório montado, com a pergunta escrita e a escolha de fotos', () => {
    expect(montado.vimos).toMatchObject([
      {
        pergunta: 'Altura do pasto',
        medidas: [{ texto: 'Pasto 7 · 19 cm' }],
        fotos: [{ id: 'foto-1', vai: false }],
      },
    ]);
    expect(montado.resumo.texto).toBe('Cerca caída.');
  });

  it('o congelado volta da entrega igual; o que não dá para ler vira nulo sem derrubar a entrega', () => {
    const entrega = { entregaId: ID, visitaId: 'v2', versao: 1, entregueEm: EM, caminho: 'f1/a.pdf' };
    const relatorio = congelarRelatorio(montado);
    expect(esquemaDaEntregaDaVisita.parse({ ...entrega, relatorio }).relatorio).toEqual(relatorio);
    expect(esquemaDaEntregaDaVisita.parse({ ...entrega, relatorio: null }).relatorio).toBeNull();
    expect(esquemaDaEntregaDaVisita.parse({ ...entrega, relatorio: { outro: 1 } }).relatorio).toBeNull();
  });

  it('entregas saem da mais nova para a mais antiga', () => {
    const entrega = { entregaId: ID, visitaId: 'v2', entregueEm: EM, caminho: 'f1/a.pdf', relatorio: null };
    const entregas = [1, 3, 2].map((versao) => ({ ...entrega, versao }));
    expect(esquemaDasFontesDoRelatorio.parse({ ...FONTES, entregas }).entregas.map(({ versao }) => versao)).toEqual([
      3, 2, 1,
    ]);
  });

  it('a linha guardada vai e volta igual', () => {
    expect(linhaDoRelatorioDaVisita(esquemaDaLinhaDoRelatorioDaVisita.parse(RELATORIO))).toEqual(RELATORIO);
  });
});

describe('SAA-267 · preparo lido do banco ou guardado no aparelho', () => {
  const ULTIMA = {
    visitaId: 'v1',
    dia: '2026-11-21',
    encerradaEm: '2026-11-21T15:00:00Z',
    entregueEm: '2026-11-22T15:00:00Z',
    versao: 1,
    resumo: 'Tudo certo.',
    checkinEm: null,
    roteiroVersaoId: null,
    roteiro: [RESPOSTA],
  };
  const PREPARO = {
    fazendaId: 'f1',
    geradoEm: EM,
    ultima: ULTIMA,
    acoes: [],
    alertas: [],
    pastos: FONTES.pastos,
    roteiros: [PUBLICADO, { ...PUBLICADO, conteudo: { tipo: 'outro' } }],
  };

  it('mostra o que ficou em Atenção e ignora versão de roteiro que não sabe ler', () => {
    const preparo = montarPreparo(esquemaDoPreparoDaVisita.parse(PREPARO));
    expect(preparo.ultima?.itens).toMatchObject([{ pergunta: 'Altura do pasto' }]);
    expect(preparo.roteiros).toHaveLength(1);
  });

  it('preparo guardado antes da visita anterior existir no contrato continua abrindo', () => {
    const antigo = esquemaDoPreparoDaVisita.parse({ ...PREPARO, ultima: null });
    expect(montarPreparo(antigo).temVisitaAnterior).toBe(false);
    const anterior = { visitaId: 'v1', encerradaEm: EM };
    const novo = esquemaDoPreparoDaVisita.parse({ ...PREPARO, ultima: null, anterior });
    expect(montarPreparo(novo).temVisitaAnterior).toBe(true);
  });

  it('resposta ilegível da última não derruba o preparo; chave nova é ignorada', () => {
    const lido = esquemaDoPreparoDaVisita.parse({
      ...PREPARO,
      novidade: 1,
      ultima: { ...ULTIMA, roteiro: [{ formato: 'desconhecido' }] },
    });
    expect(montarPreparo(lido).ultima?.itens).toBeNull();
  });
});

describe('SAA-267 · placares 12, 13 e 15 · escrita do relatório e da foto reduzida', () => {
  const pedido = (comando: object) =>
    esquemaDoPedidoDoRelatorioDaVisita.safeParse({ chave: ID, id: ID, comando }).success;
  const foto = { fazendaId: ID, visitaId: ID, fotoId: ID, largura: 1200, altura: 900, jpegBase64: 'AAAA' };
  const aceita = (troca: object) => esquemaDeGuardarFotoDoRelatorio.safeParse({ ...foto, ...troca }).success;

  it('salvar exige o texto que foi lido; escolher fotos exige ao menos uma', () => {
    expect(pedido({ tipo: 'salvar_resumo', resumo: '', lido: null })).toBe(true);
    expect(pedido({ tipo: 'salvar_resumo', resumo: 'x' })).toBe(false);
    expect(pedido({ tipo: 'escolher_fotos', escolhas: [{ fotoId: ID, vai: true }] })).toBe(true);
    expect(pedido({ tipo: 'escolher_fotos', escolhas: [] })).toBe(false);
  });

  it.each([
    [{}, true],
    [{ largura: 750, altura: 1000 }, true],
    [{ largura: 999, altura: 999 }, false],
    [{ largura: 1201 }, false],
    [{ jpegBase64: 'A'.repeat(TAMANHO_DA_FOTO_DO_RELATORIO_EM_BASE64 + 4) }, false],
  ])('confere tamanho e lado da foto', (troca, esperado) => {
    expect(aceita(troca)).toBe(esperado);
  });
});
