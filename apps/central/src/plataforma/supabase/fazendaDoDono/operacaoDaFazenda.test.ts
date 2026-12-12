import type { DadosDosLotesDaTelaDeRebanho, EntradaDaTelaDePlanos } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { pastagemDaFazenda, type LinhaDoPastoDaPastagem } from './pastagemDaFazenda.ts';
import { rebanhoDaFazenda } from './rebanhoDaFazenda.ts';
import { nutricaoDaFazenda, type EntradaDaNutricao } from './nutricaoDaFazenda.ts';
import { planoTaticoDaFazenda } from './planoTaticoDaFazenda.ts';
import { resultadosDaBuscaNaFazenda } from './buscaDaFazenda.ts';

const LOTE_DA_TELA = {
  id: 'L-0001',
  nome: 'Vacas paridas do Brejão',
  retiro: 'Retiro do Brejão',
  pasto: 'Pasto do Brejão',
  composicao: 'Vaca com cria 300 · Bezerro ao pé 150',
  categoria: 'Vaca com cria',
  criadoEm: '2026-11-01',
  cabecas: 450,
  ua: 405.5,
  uaEstimada: 'nao' as const,
  pesoKg: 340,
  pesagemEm: '14/11',
  suplemento: 'Sal mineral 80',
  metaGramas: 100,
  situacao: 'enviado' as const,
};

const DADOS_DO_REBANHO: DadosDosLotesDaTelaDeRebanho = {
  retiros: ['Retiro do Brejão'],
  categorias: ['Vaca com cria'],
  encerrados: 0,
  consumoTotalKgDia: 45,
  lotes: [
    LOTE_DA_TELA,
    { ...LOTE_DA_TELA, id: 'L-0002', nome: 'Touros', cabecas: 48, ua: 72, pesoKg: null, pesagemEm: null },
  ],
};

describe('T-210 · rebanho do dono vem do cadastro real', () => {
  it('soma as unidades animais e mantém o peso nulo quando não há pesagem', () => {
    const rebanho = rebanhoDaFazenda(DADOS_DO_REBANHO);
    expect(rebanho.unidadesAnimais).toBe(478);
    expect(rebanho.lotes[1]).toMatchObject({ nome: 'Touros', cabecas: 48, pesoMedioKg: null });
  });

  it('não inventa lote: devolve exatamente os lotes ativos que o leitor entregou', () => {
    const rebanho = rebanhoDaFazenda(DADOS_DO_REBANHO);
    expect(rebanho.lotes.map((lote) => lote.nome)).toEqual(['Vacas paridas do Brejão', 'Touros']);
  });
});

const POLIGONO: ReadonlyArray<readonly [number, number]> = [
  [-14.1, -52.1],
  [-14.2, -52.1],
  [-14.2, -52.2],
];

const PASTO = {
  id: 'p1',
  nome: 'Pasto do Brejão',
  retiro: 'Retiro do Brejão',
  areaHa: 349.6,
  areaEfetivaHa: 279.68,
  cabecas: 450,
  lotacaoUaHa: 0.8,
  suporteUaHa: 1,
  vedado: false,
  invasoras: 2,
  poligono: POLIGONO,
};

function pasto(mudanca: Partial<LinhaDoPastoDaPastagem>): LinhaDoPastoDaPastagem {
  return { ...PASTO, ...mudanca };
}

describe('T-230 · pastagem do dono (D-884 e situação da lotação)', () => {
  it('a eficiência é a área efetiva sobre a área oficial', () => {
    const pastagem = pastagemDaFazenda([PASTO]);
    expect(pastagem.eficienciaPercentual).toBe(80);
  });

  it('lotação acima do suporte vira atenção e muito acima vira crítico', () => {
    expect(pastagemDaFazenda([pasto({ lotacaoUaHa: 1.05 })]).pastos[0]?.lotacao).toBe('warning');
    expect(pastagemDaFazenda([pasto({ lotacaoUaHa: 1.2 })]).pastos[0]?.lotacao).toBe('danger');
  });

  it('vedado manda no selo e sem suporte calculado o selo é "sem base"', () => {
    expect(pastagemDaFazenda([pasto({ vedado: true, lotacaoUaHa: 3 })]).pastos[0]?.lotacao).toBe('vedado');
    expect(pastagemDaFazenda([pasto({ suporteUaHa: 0 })]).pastos[0]?.lotacao).toBe('sem_base');
  });

  it('pasto sem área oficial não recebe área inventada e o polígono é o do cadastro', () => {
    const semArea = pastagemDaFazenda([pasto({ areaHa: null, areaEfetivaHa: 0 })]).pastos[0];
    expect(semArea?.areaHa).toBeNull();
    expect(semArea?.poligono).toHaveLength(3);
  });
});

const PAN: EntradaDaNutricao['pan'] = {
  celulas: [
    { categoria: 'vaca_com_cria', mes: 12, celula: { tipo: 'suplemento', suplemento: 's1', consumo: 100 } },
    { categoria: 'touro', mes: 12, celula: { tipo: 'suplemento', suplemento: 's2', consumo: 120 } },
  ],
  suplementos: [
    { suplemento: 's1', custoPorKg: 2, pesoDoSaco: 25 },
    { suplemento: 's2', custoPorKg: { tipo: 'sem_preco' }, pesoDoSaco: { tipo: 'sem_peso' } },
  ],
};

const LOTE_VACAS: EntradaDaNutricao['lotes'][number] = {
  id: 'lote-1',
  nome: 'Vacas paridas do Brejão',
  lote_composicao: [
    { cabecas: 300, categoria_animal: { codigo: 'vaca_com_cria', nome: 'Vaca com cria' } },
    { cabecas: 150, categoria_animal: { codigo: 'bezerro_mamando', nome: 'Bezerro ao pé' } },
  ],
  lote_cocho: [{ suplemento_id: 's1' }],
};

const LOTE_TOUROS: EntradaDaNutricao['lotes'][number] = {
  id: 'lote-2',
  nome: 'Touros',
  lote_composicao: [{ cabecas: 48, categoria_animal: { codigo: 'touro', nome: 'Touro' } }],
  lote_cocho: [{ suplemento_id: 's2' }],
};

function entradaDaNutricao(mudanca: Partial<EntradaDaNutricao> = {}): EntradaDaNutricao {
  return {
    lotes: [LOTE_VACAS, LOTE_TOUROS],
    suplementos: [
      { id: 's1', nome: 'Sal mineral 80', tipo: 'mineral', consumo_referencia_g: 80 },
      { id: 's2', nome: 'Proteinado da seca 40', tipo: 'proteinado', consumo_referencia_g: 400 },
    ],
    distribuicoes: [
      { payload: { loteId: 'lote-1', suplementoId: 's1', sacos: 9, cochoId: 'c1' } },
      { payload: { loteId: 'lote-2', suplementoId: 's2', sacos: 1, cochoId: 'c2' } },
    ],
    pan: PAN,
    mes: 12,
    pesoDoSacoPadrao: 30,
    vePreco: true,
    ...mudanca,
  };
}

describe('T-220 · nutrição do dono compara com o alvo do PAN', () => {
  it('calcula o consumo por cabeça e dia da semana com o peso do saco do PAN', () => {
    const nutricao = nutricaoDaFazenda(entradaDaNutricao());
    expect(nutricao.diasDeConsumo).toBe(7);
    expect(nutricao.lotes[0]?.consumoGramas).toBe(Math.round(((9 * 25) / 450 / 7) * 1000));
    expect(nutricao.lotes[0]?.alvoGramas).toBe(100);
  });

  it('D-054 · sem permissão a leitura não traz custo; com permissão traz o custo do PAN', () => {
    const semPreco = nutricaoDaFazenda(entradaDaNutricao({ vePreco: false }));
    expect(semPreco.lotes[0]?.custoPorCabeca).toBeNull();
    const comPreco = nutricaoDaFazenda(entradaDaNutricao());
    expect(comPreco.lotes[0]?.custoPorCabeca).toBeCloseTo((71 / 1000) * 2, 4);
  });

  it('lote sem lançamento não vira consumo zero: fica sem lançamento e sem base', () => {
    const nutricao = nutricaoDaFazenda(entradaDaNutricao({ distribuicoes: [] }));
    expect(nutricao.lotes[0]).toMatchObject({ consumoGramas: null, situacao: 'sem_base' });
  });

  it('alvo ausente no PAN cai para o consumo de referência do suplemento', () => {
    const nutricao = nutricaoDaFazenda(
      entradaDaNutricao({
        pan: { celulas: [], suplementos: PAN.suplementos },
      }),
    );
    expect(nutricao.lotes[1]?.alvoGramas).toBe(400);
  });

  it('a demanda da semana soma cabeças × alvo × 7 e fica sem base quando não há alvo', () => {
    const nutricao = nutricaoDaFazenda(entradaDaNutricao());
    expect(nutricao.demandaDaSemanaKg).toBe(Math.round(((450 * 100 + 48 * 120) / 1000) * 7));
    expect(nutricaoDaFazenda(entradaDaNutricao({ pan: null, lotes: [] })).demandaDaSemanaKg).toBeNull();
  });
});

const ENTRADA = (mudanca: Partial<EntradaDaTelaDePlanos>): EntradaDaTelaDePlanos => ({
  id: 'e1',
  categoriaId: null,
  data: '2026-12-10',
  sistemaId: 's1',
  cabecas: 200,
  dias: 90,
  situacao: 'planejada',
  saida: '2027-03-10',
  cabecasReais: null,
  ...mudanca,
});

describe('T-240 · plano tático do dono usa o que foi planejado e realizado', () => {
  const planoPublicado = {
    ano: 2026,
    revisao: 1,
    categorias: [],
    titulo: 'Plano Tático 2026',
    versaoPublicada: 1,
    alteracoes: 0,
    detalheDaBase: 'conteúdo da versão 1',
    editando: '',
    periodo: '2026',
    capacidadeDoConfinamento: 0,
    sistemaDoConfinamento: '',
    versoes: [],
    sistemas: [
      { id: 's1', nome: 'Terminação a pasto', diasPadrao: 90, capacidade: 200, ativo: 'sim' as const },
      { id: 's2', nome: 'Cria', diasPadrao: 90, capacidade: 0, ativo: 'sim' as const },
    ],
    entradas: [
      ENTRADA({ id: 'e1', cabecas: 200, situacao: 'realizada', cabecasReais: 180 }),
      ENTRADA({ id: 'e2', cabecas: 120, situacao: 'planejada', data: '2027-01-05' }),
      ENTRADA({ id: 'e3', cabecas: 90, situacao: 'cancelada' }),
      ENTRADA({ id: 'e4', sistemaId: 's2', cabecas: 300, situacao: 'realizada', cabecasReais: 250 }),
    ],
    meses: [],
  };

  it('planejado ignora a entrada cancelada e realizado usa as cabeças reais', () => {
    const plano = planoTaticoDaFazenda(planoPublicado, '2026-12-10');
    expect(plano.sistemas[0]).toMatchObject({ nome: 'Terminação a pasto', planejado: 320, realizado: 180 });
  });

  it('a próxima etapa é a próxima entrada planejada depois de hoje', () => {
    const plano = planoTaticoDaFazenda(planoPublicado, '2026-12-10');
    expect(plano.sistemas[0]?.proximaEtapa).toBe('Entrada em 05/01 · 120 cab');
    expect(plano.sistemas[1]?.proximaEtapa).toBe('Sem entrada planejada');
  });

  it('a vigência é o período da versão publicada', () => {
    expect(planoTaticoDaFazenda(planoPublicado, '2026-12-10').vigencia).toBe('2026');
  });
});

describe('T-111 · D-863 · busca do dono só devolve o que veio da própria fazenda', () => {
  const linha = (
    tipo: 'cliente' | 'lote' | 'pasto' | 'entrega' | 'documento',
    id: string,
    fazendaId: string | null,
  ) => ({
    tipo,
    id,
    titulo: `Título ${id}`,
    subtitulo: `Contexto ${id}`,
    fazendaId,
    clienteId: 'c1',
    total: 6,
  });
  const resultados = resultadosDaBuscaNaFazenda(
    [
      linha('lote', 'l1', 'f1'),
      linha('pasto', 'p1', 'f1'),
      linha('entrega', 'en1', 'f1'),
      linha('documento', 'd1', 'f1'),
      linha('pasto', 'p9', 'f9'),
      linha('cliente', 'c1', 'f1'),
    ],
    'f1',
  );

  it('lista lote, pasto, entrega e documento da fazenda, com o subtítulo do servidor como contexto', () => {
    expect(resultados.map((resultado) => resultado.tipo)).toEqual(['lote', 'pasto', 'entrega', 'documento']);
    expect(resultados[1]?.contexto).toBe('Contexto p1');
  });

  it('cada resultado carrega o id com o tipo, para não colidir entre tabelas', () => {
    expect(resultados.map((resultado) => resultado.id)).toEqual(['lote:l1', 'pasto:p1', 'entrega:en1', 'documento:d1']);
  });
});
