import type { RelatoriosEmMemoria } from '@central/aplicacao/testes';
import type {
  AcaoDoPlano,
  FotoDaVisita,
  ItemDoRoteiro,
  PapelDaMaxima,
  RoteiroPublicado,
  Visita,
} from '@central/dominio';
import { sucesso } from '@central/dominio';
import { act } from '@testing-library/react';
import {
  abrirComoPapel,
  CENTRAL_COMPLETA,
  CONSULTOR_DE_TESTE,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';

type Item = RoteiroPublicado['conteudo']['secoes'][number]['itens'][number];

const PERGUNTA: Item = {
  id: 'cocho',
  pergunta: 'Cocho limpo',
  tipo: '',
  detalheDoTipo: '',
  marca: '',
  sugereAcao: 'nao',
  fotoObrigatoria: 'nao',
  recomendacaoLigada: '',
  medida: null,
};

export const CM_POR_CABECA: Item = {
  ...PERGUNTA,
  id: 'espaco',
  pergunta: 'Espaço de cocho',
  sugereAcao: 'sim',
  medida: { forma: 'numero', unidade: 'cm', alvo: { sentido: 'minimo', valor: 30 } },
};
export const ALTURA_DO_PASTO: Item = {
  ...PERGUNTA,
  id: 'altura',
  pergunta: 'Altura do pasto',
  medida: { forma: 'por_pasto', unidade: 'cm', alvo: null },
};

export function roteiroDeTeste(
  versaoId: string,
  itens: ReadonlyArray<Item>,
  valeDesde = '2026-11-01',
): RoteiroPublicado {
  return {
    versaoId,
    numero: 1,
    valeDesde: Date.parse(`${valeDesde}T12:00:00Z`),
    conteudo: { tipo: 'roteiro_visita', tiposDeResposta: [], secoes: [{ id: 'cocho', titulo: 'Cochos', itens }] },
  };
}

export const ROTEIRO = roteiroDeTeste('roteiro-1', [PERGUNTA, CM_POR_CABECA, ALTURA_DO_PASTO]);

export function resposta(itemId: string, resto: Partial<ItemDoRoteiro> = {}): ItemDoRoteiro {
  return {
    item: '',
    resposta: 'ok',
    observacao: '',
    doCelular: { itemId, fotoRef: null, em: '2026-12-01T12:00:00Z' },
    ...resto,
  };
}

export const CONCLUIDA: Visita = {
  id: 'visita-1',
  fazendaId: 'fazenda-exemplo',
  versao: 4,
  consultorId: CONSULTOR_DE_TESTE.usuarioId,
  dia: '2026-12-01',
  hora: '07:30:00',
  objetivo: 'Visita mensal',
  situacao: 'concluida',
  roteiro: [
    resposta('cocho'),
    resposta('espaco', {
      resposta: 'problema',
      observacao: 'Cocho curto',
      medidas: [{ pastoId: null, valor: 22.5 }],
    }),
  ],
  roteiroVersaoId: 'roteiro-1',
  kmInicial: 100,
  kmFinal: 160,
  checkinEm: '2026-12-01T11:00:00Z',
  checkoutEm: '2026-12-01T19:00:00Z',
  relatorio: 'Aguadas boas.',
  motivo: null,
};
export const EM_ANDAMENTO: Visita = { ...CONCLUIDA, situacao: 'em_andamento', kmFinal: null, checkoutEm: null };
export const AGENDADA: Visita = {
  ...CONCLUIDA,
  id: 'visita-2',
  dia: '2026-12-02',
  situacao: 'agendada',
  roteiro: [],
  roteiroVersaoId: null,
  kmInicial: null,
  kmFinal: null,
  checkinEm: null,
  checkoutEm: null,
  relatorio: '',
};

export function acaoDeTeste(resto: Partial<AcaoDoPlano>): AcaoDoPlano {
  return {
    id: 'acao-1',
    fazendaId: 'fazenda-exemplo',
    versao: 1,
    titulo: 'Aumentar o cocho',
    detalhe: '',
    area: 'nutricao',
    prioridade: 'alta',
    origem: 'visita',
    origemId: 'visita-1',
    retiroId: null,
    prazo: '2026-12-20',
    responsavelId: 'gerente',
    situacao: 'aberta',
    motivo: null,
    feitaPor: null,
    feitaEm: null,
    validadaPor: null,
    validadaEm: null,
    criadaPor: CONSULTOR_DE_TESTE.usuarioId,
    ...resto,
  };
}

export function fotoDeTeste(id: string, resto: Partial<FotoDaVisita> = {}) {
  return {
    id,
    visitaId: 'visita-1',
    eventoId: `evento-${id}`,
    tipoDoEvento: 'roteiro_item',
    itemId: 'espaco',
    caminho: `fazenda-exemplo/${id}.jpg`,
    ...resto,
  };
}

const NOMES = [
  { usuarioId: CONSULTOR_DE_TESTE.usuarioId, nome: 'Renata Alves', papel: 'consultor_secundario' as const },
  { usuarioId: 'responsavel', nome: 'Ana Prado', papel: 'consultor_responsavel' as const },
  { usuarioId: 'gerente', nome: 'João Gerente', papel: 'gerente' as const },
];

export async function sairEVoltar({ roteador }: ReturnType<typeof abrirComoPapel>, caminho: string) {
  await act(() => roteador.navigate('/agenda'));
  await act(() => roteador.navigate(caminho));
}

export function abrirRotina(
  caminho: string,
  cenario: {
    readonly gestao?: CenarioDaCentral['gestao'];
    readonly relatorios?: RelatoriosEmMemoria;
    readonly canal?: CenarioDaCentral['canalDaGestao'];
    readonly papel?: PapelDaMaxima;
    readonly vinculos?: CenarioDaCentral['vinculos'];
  } = {},
) {
  const { papel = 'consultor_responsavel', canal } = cenario;
  const vinculos = [{ papel, fazendaId: 'fazenda-exemplo' }];
  const autor = { id: CONSULTOR_DE_TESTE.usuarioId, vinculos, equipeMaxima: ['consultor' as const] };
  return abrirComoPapel('consultor', caminho, {
    flags: CENTRAL_COMPLETA,
    vinculos: cenario.vinculos ?? { lerUsuarioNaFazenda: () => Promise.resolve(sucesso(autor)) },
    ...(canal === undefined ? {} : { canalDaGestao: canal }),
    gestao: {
      autor,
      visitas: [CONCLUIDA],
      nomes: NOMES,
      relatorios: { roteiros: [ROTEIRO], ...cenario.relatorios },
      ...cenario.gestao,
    },
  });
}
