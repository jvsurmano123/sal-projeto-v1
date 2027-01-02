import {
  esquemaDaLinhaDaVisita,
  esquemaDoConteudoDoPadraoDocumental,
  esquemaDoLancamentoDoCampo,
  esquemaDoPacoteDoConsultor,
  esquemaDoPedidoDaVisita,
  roteiroParaAparelhoAntigo,
  roteiroParaGravar,
} from '@central/contratos';
import { itemComMedida, medidaDoItem, type ItemDoRoteiroDeVisita, type MedidaDoItem } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { esquemaAntigoDoPacoteDoConsultor } from './pacoteDoConsultorAntigoDeTeste.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const OUTRO_ID = '0190f3a2-7c4e-7a10-9b1d-0000000000a2';
const EM = '2026-12-21T12:00:00Z';
const MEDIDA: MedidaDoItem = { forma: 'por_pasto', unidade: 'cm', alvo: { sentido: 'minimo', valor: 25 } };

const ITEM: ItemDoRoteiroDeVisita = itemComMedida(
  {
    id: 'altura-pasto',
    pergunta: 'Altura do pasto',
    tipo: '',
    detalheDoTipo: '',
    marca: '',
    sugereAcao: 'sim',
    fotoObrigatoria: 'nao',
    recomendacaoLigada: '',
  },
  MEDIDA,
);
const ROTEIRO = {
  tipo: 'roteiro_visita' as const,
  tiposDeResposta: [],
  secoes: [{ id: 'pasto', titulo: 'Pasto', itens: [ITEM] }],
};

const LINHA = {
  id: 'v1',
  fazenda_id: 'f1',
  versao: 1,
  consultor_id: 'c1',
  dia: '2026-12-21',
  hora: '08:00',
  objetivo: 'Mensal',
  situacao: 'concluida',
  km_inicial: null,
  km_final: null,
  checkin_em: null,
  checkout_em: null,
  relatorio: '',
  motivo: null,
};

function lancamento(tipo: string, payload: object) {
  return esquemaDoLancamentoDoCampo.safeParse({
    id: ID,
    fazendaId: OUTRO_ID,
    diaFato: '2026-12-21',
    registradoEm: EM,
    payloadVersao: 3,
    regraVersao: '2',
    versoesConhecidas: {},
    tipo,
    payload,
  }).success;
}

function lerRoteiro(roteiro: ReadonlyArray<unknown>) {
  const lida = esquemaDaLinhaDaVisita.safeParse({ ...LINHA, roteiro });
  return lida.success ? lida.data.roteiro : null;
}

const RESPOSTA = { visitaId: ID, itemId: 'limpo', situacao: 'ok', fotoRef: null, em: EM };
const GRAVADA = { itemId: 'limpo', situacao: 'ok', fotoRef: null, em: EM };

describe('SAA-267 · placar 21 · o aparelho antigo continua enviando', () => {
  const ABERTA = {
    visitaId: ID,
    objetivo: 'Mensal',
    hora: '08:00',
    local: { latitude: -15, longitude: -56, precisaoEmMetros: 8 },
    em: EM,
  };

  it('aceita o payload antigo e o novo, e recusa chave desconhecida ou medida inválida', () => {
    const medidas = [{ pastoId: OUTRO_ID, valor: 22.5 }];
    expect(lancamento('visita_aberta', ABERTA)).toBe(true);
    expect(lancamento('visita_aberta', { ...ABERTA, roteiroVersaoId: OUTRO_ID })).toBe(true);
    expect(lancamento('roteiro_item', RESPOSTA)).toBe(true);
    expect(lancamento('roteiro_item', { ...RESPOSTA, medidas, observacao: '', quantidadeDeFotos: 0 })).toBe(true);
    expect(lancamento('roteiro_item', { ...RESPOSTA, quantidadeDeFotos: 0, fotosDescartadas: 1 })).toBe(true);
    for (const fotosDescartadas of [-1, 0.5, '1'])
      expect(lancamento('roteiro_item', { ...RESPOSTA, fotosDescartadas })).toBe(false);
    expect(lancamento('roteiro_item', { ...RESPOSTA, nota: 5 })).toBe(false);
    expect(lancamento('roteiro_item', { ...RESPOSTA, medidas: [{ pastoId: null, valor: 1.234 }] })).toBe(false);
  });

  it('lê os eventos de ação; reabrir pede motivo', () => {
    expect(lancamento('acao_validada', { acaoId: ID, visitaId: null, em: EM })).toBe(true);
    expect(lancamento('acao_reaberta', { acaoId: ID, visitaId: OUTRO_ID, motivo: 'Faltou', em: EM })).toBe(true);
    expect(lancamento('acao_reaberta', { acaoId: ID, visitaId: null, motivo: ' ', em: EM })).toBe(false);
  });

  it('o esquema antigo do pacote lê o roteiro novo sem a medida e as ações com campos a mais', () => {
    const acao = {
      id: 'a1',
      titulo: 'Ação',
      detalhe: null,
      area: 'nutricao',
      prioridade: 'alta',
      prazo: '2026-12-30',
      responsavelId: 'c1',
      origem: 'visita',
      situacao: 'feita',
      feitaEm: '2026-12-20',
      validadaEm: null,
      motivo: null,
    };
    const pacote = { roteiro: roteiroParaAparelhoAntigo(ROTEIRO), agenda: [], acoes: [acao], pessoas: [] };
    expect(esquemaAntigoDoPacoteDoConsultor.safeParse(pacote).success).toBe(true);
    expect(esquemaAntigoDoPacoteDoConsultor.safeParse({ ...pacote, roteiro: ROTEIRO }).success).toBe(false);
    expect(esquemaAntigoDoPacoteDoConsultor.safeParse({ ...pacote, preparo: {} }).success).toBe(false);
    const novo = esquemaDoPacoteDoConsultor.parse(pacote);
    expect(novo.roteiro.secoes[0]?.itens.map(medidaDoItem)).toEqual([MEDIDA]);
  });

  it('pacote sem roteiro publicado vira roteiro vazio e não derruba o resto', () => {
    const lido = esquemaDoPacoteDoConsultor.parse({ roteiro: {}, agenda: [], acoes: [] });
    expect(lido.roteiro).toEqual({ tipo: 'roteiro_visita', tiposDeResposta: [], secoes: [] });
  });
});

describe('SAA-267 · placar 21 · visitas gravadas em todos os formatos', () => {
  it('lê os itens antigos do computador, o do celular e o repetido', () => {
    const antigos = ['Cochos', 'Aguadas'].map((item) => ({ item, resposta: null, observacao: '' }));
    const roteiro = lerRoteiro([...antigos, GRAVADA, { ...GRAVADA, situacao: 'problema', em: '2026-12-21T13:00:00Z' }]);
    expect(roteiro).toHaveLength(3);
    expect(roteiro?.at(-1)).toMatchObject({ resposta: 'problema' });
    expect(roteiro?.at(-1)).not.toHaveProperty('medidas');
  });

  it('grava e lê de volta medida, observação limpa, fotos, origem e hora de chegada', () => {
    const completo = {
      ...GRAVADA,
      recebidoEm: '2026-12-21T12:05:00+00:00',
      origem: 'computador',
      medidas: [{ pastoId: 'p1', valor: 22.5 }],
      observacao: '',
      quantidadeDeFotos: 2,
      fotosDescartadas: 1,
    };
    const lido = lerRoteiro([completo]);
    expect(lido).toMatchObject([{ observacao: '', observacaoLimpa: true, quantidadeDeFotos: 2, fotosDescartadas: 1 }]);
    expect(roteiroParaGravar(lido ?? [])).toEqual([completo]);
    expect(roteiroParaGravar(lerRoteiro([GRAVADA]) ?? [])).toEqual([GRAVADA]);
  });

  it('a linha traz a versão do roteiro quando a coluna existe', () => {
    const ler = (troca: object) => esquemaDaLinhaDaVisita.parse({ ...LINHA, roteiro: [], ...troca }).roteiroVersaoId;
    expect(ler({ roteiro_versao_id: ID })).toBe(ID);
    expect(ler({ roteiro_versao_id: null })).toBeNull();
    expect(ler({})).toBeUndefined();
  });
});

describe('SAA-267 · placares 3, 4 e 5 · escrita estrita', () => {
  const pedido = (comando: object) => esquemaDoPedidoDaVisita.safeParse({ chave: ID, id: OUTRO_ID, comando }).success;
  const resposta = { itemId: 'limpo', situacao: 'ok', medidas: [], observacao: '' };

  it('responder por item e fixar a versão na chegada', () => {
    expect(pedido({ tipo: 'fazer_checkin', kmInicial: 1 })).toBe(true);
    expect(pedido({ tipo: 'fazer_checkin', kmInicial: 1, roteiroVersaoId: ID })).toBe(true);
    expect(pedido({ tipo: 'responder_itens', respostas: [resposta] })).toBe(true);
    expect(pedido({ tipo: 'responder_itens', respostas: [] })).toBe(false);
    expect(pedido({ tipo: 'responder_itens', respostas: [{ ...resposta, em: EM }] })).toBe(false);
  });

  it('o roteiro publicado aceita item com e sem medida, e recusa medida fora do formato', () => {
    const roteiro = (medida?: unknown) =>
      esquemaDoConteudoDoPadraoDocumental.safeParse({
        ...ROTEIRO,
        secoes: [{ id: 'pasto', titulo: 'Pasto', itens: [{ ...ITEM, medida }] }],
      }).success;
    expect(roteiro()).toBe(true);
    expect(roteiro(null)).toBe(true);
    expect(roteiro(MEDIDA)).toBe(true);
    expect(roteiro({ ...MEDIDA, forma: 'texto' })).toBe(false);
    expect(roteiro({ ...MEDIDA, casas: 2 })).toBe(false);
  });
});
