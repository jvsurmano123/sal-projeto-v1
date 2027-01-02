import type {
  AcaoDoCampo,
  ItemDoRoteiroDeVisita,
  MedidaDoItem,
  PacoteDoCampo,
  UsuarioParaAutorizar,
} from '@central/dominio';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { I } from '../../rotina/testes/apoio.ts';

export const VERSAO_1 = '0b000000-0000-4000-8000-000000000001';
export const VERSAO_2 = '0b000000-0000-4000-8000-000000000002';
export const ACAO_FEITA = '0d000000-0000-4000-8000-000000000001';
export const ACAO_VENCIDA = '0d000000-0000-4000-8000-000000000002';

export function consultor(papel: 'consultor_responsavel' | 'consultor_secundario' | 'gestor_regiao') {
  return {
    id: I.usuario,
    vinculos: [{ papel, fazendaId: I.fazenda }],
    equipeMaxima: [],
  } satisfies UsuarioParaAutorizar;
}

export function pergunta(id: string, texto: string, troca: Partial<ItemDoRoteiroDeVisita> = {}): ItemDoRoteiroDeVisita {
  const tipo = 'Ok · Atenção · Problema';
  const fixos = { tipo, detalheDoTipo: tipo, marca: '', recomendacaoLigada: '' };
  return { id, pergunta: texto, ...fixos, sugereAcao: 'nao', fotoObrigatoria: 'nao', ...troca };
}

export const ESPACO: MedidaDoItem = { forma: 'numero', unidade: 'cm', alvo: { sentido: 'minimo', valor: 30 } };

export function roteiroCom(itens: ReadonlyArray<ItemDoRoteiroDeVisita>) {
  const secoes = itens.length === 0 ? [] : [{ id: 's1', titulo: 'Geral', itens }];
  return { tipo: 'roteiro_visita' as const, tiposDeResposta: [], secoes };
}

export function publicada(versaoId: string, publicadoEm: string, itens: ReadonlyArray<ItemDoRoteiroDeVisita>) {
  return { versaoId, numero: 1, publicadoEm, vigenteDesde: publicadoEm.slice(0, 10), conteudo: roteiroCom(itens) };
}

const ACOES_DO_PREPARO = [
  {
    id: ACAO_FEITA,
    titulo: 'Limpar os cochos',
    detalhe: '',
    prazo: '2026-12-10',
    responsavelId: 'joao',
    responsavel: 'João de Teste',
    situacao: 'feita',
    motivo: null,
    feitaEm: '2026-12-01T10:00:00Z',
    validadaEm: null,
  },
  {
    id: ACAO_VENCIDA,
    titulo: 'Vedar o pasto',
    detalhe: '',
    prazo: '2026-11-30',
    responsavelId: 'marta',
    responsavel: 'Marta de Teste',
    situacao: 'aberta',
    motivo: null,
    feitaEm: null,
    validadaEm: null,
  },
];

export const PERGUNTAS = [
  pergunta('espaco', 'Espaço de cocho', { medida: ESPACO, sugereAcao: 'sim' }),
  pergunta('invasoras', 'Invasoras', { medida: { forma: 'escala', unidade: '', alvo: null } }),
  pergunta('altura', 'Altura do pasto', {
    medida: { forma: 'por_pasto', unidade: 'cm', alvo: { sentido: 'minimo', valor: 25 } },
  }),
  pergunta('limpo', 'Cocho limpo', { medida: null }),
];

export function preparoCru(troca: object = {}) {
  return {
    fazendaId: I.fazenda,
    geradoEm: '2026-12-02T21:40:00Z',
    ultima: {
      visitaId: '0a000000-0000-4000-8000-0000000000aa',
      dia: '2026-11-23',
      encerradaEm: '2026-11-23T18:00:00Z',
      entregueEm: '2026-11-24T18:00:00Z',
      versao: 1,
      resumo: 'Pasto curto no Retiro Sede.',
      checkinEm: '2026-11-23T12:00:00Z',
      roteiroVersaoId: VERSAO_1,
      roteiro: [
        { itemId: 'limpo', situacao: 'problema', fotoRef: null, em: '2026-11-23T13:00:00Z', observacao: 'Sobra velha' },
        { itemId: 'invasoras', situacao: 'ok', fotoRef: null, em: '2026-11-23T13:10:00Z' },
      ],
    },
    acoes: ACOES_DO_PREPARO,
    alertas: [
      {
        id: 'alerta-1',
        titulo: 'Consumo abaixo do previsto',
        detalhe: 'Lote 3',
        gravidade: 'critico',
        abertoEm: '2026-12-01T12:00:00Z',
      },
    ],
    pastos: [],
    roteiros: [publicada(VERSAO_1, '2026-11-01T10:00:00Z', PERGUNTAS)],
    ...troca,
  };
}

function acaoDoPacote(id: string, titulo: string, situacao: AcaoDoCampo['situacao']): AcaoDoCampo {
  const fixos = { detalhe: null, area: 'gestao', prioridade: 'media', origem: 'visita', feitaEm: null } as const;
  return { id, titulo, situacao, prazo: '2026-12-10', responsavelId: 'joao', ...fixos };
}

type OpcoesDoPacote = {
  readonly preparo?: unknown;
  readonly doPacote?: ReadonlyArray<ItemDoRoteiroDeVisita>;
};

export function pacoteDaVisita({ preparo, doPacote = PERGUNTAS }: OpcoesDoPacote): PacoteDoCampo {
  const pacote: PacoteDoCampo = {
    ...pacoteDoCampoDeTeste({ versoes: {} }),
    acoes: [
      acaoDoPacote(ACAO_FEITA, 'Limpar os cochos', 'feita'),
      acaoDoPacote(ACAO_VENCIDA, 'Vedar o pasto', 'aberta'),
    ],
    consultor: { roteiro: roteiroCom(doPacote), agenda: [], acoes: [], pessoas: [] },
  };
  return preparo === undefined ? pacote : Object.assign(pacote, { preparo });
}

export function ligarGps(): void {
  const coords = { latitude: -15.5, longitude: -56.1, accuracy: 8 };
  const getCurrentPosition = (aoAchar: (posicao: { readonly coords: typeof coords }) => void) => {
    aoAchar({ coords });
  };
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } });
}

export function desligarGps(): void {
  Reflect.deleteProperty(navigator, 'geolocation');
}
