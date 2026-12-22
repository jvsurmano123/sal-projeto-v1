import type { ItemDoRoteiroDeVisita } from '../padroes/padroesDocumentais.ts';
import type { AcaoDaFazenda } from './acoesDoRelatorio.ts';
import type { FotoDaVisita } from './fotosDoRelatorio.ts';
import { FAZENDA } from './gestaoDeTeste.ts';
import type { FontesDoRelatorio } from './relatorioMontado.ts';
import type { ItemDoRoteiro } from './roteiroDaVisita.ts';
import type { RoteiroPublicado } from './roteiroPublicado.ts';
import type { Visita } from './visita.ts';

const CHEGADA = '2026-12-21T12:00:00Z';

function pergunta(id: string, troca: Partial<ItemDoRoteiroDeVisita> = {}): ItemDoRoteiroDeVisita {
  return {
    id,
    pergunta: `Pergunta de ${id}`,
    tipo: 'Ok · Atenção · Problema',
    detalheDoTipo: 'Ok · Atenção · Problema',
    marca: '',
    sugereAcao: 'nao',
    fotoObrigatoria: 'nao',
    recomendacaoLigada: '',
    ...troca,
  };
}

export const ROTEIRO_DE_TESTE: RoteiroPublicado = {
  versaoId: 'versao-1',
  numero: 1,
  valeDesde: Date.parse('2026-11-01T00:00:00Z'),
  conteudo: {
    tipo: 'roteiro_visita',
    tiposDeResposta: [],
    secoes: [
      {
        id: 'cocho',
        titulo: 'Cocho',
        itens: [
          pergunta('limpo'),
          pergunta('espaco', { medida: { forma: 'numero', unidade: 'cm', alvo: { sentido: 'minimo', valor: 30 } } }),
        ],
      },
      {
        id: 'pasto',
        titulo: 'Pasto',
        itens: [
          pergunta('altura', { medida: { forma: 'por_pasto', unidade: 'cm', alvo: null } }),
          pergunta('invasoras', { medida: { forma: 'escala', unidade: '', alvo: null } }),
        ],
      },
    ],
  },
};

export function respondido(
  itemId: string,
  resposta: ItemDoRoteiro['resposta'],
  troca: Partial<ItemDoRoteiro> = {},
): ItemDoRoteiro {
  return { item: '', resposta, observacao: '', doCelular: { itemId, fotoRef: null, em: CHEGADA }, ...troca };
}

export function fotoDe(id: string, itemId: string | null, tipoDoEvento = 'roteiro_item'): FotoDaVisita {
  return { id, eventoId: `evento-${id}`, tipoDoEvento, itemId, caminho: `${FAZENDA}/${id}.jpg` };
}

export function acaoDeTeste(id: string, troca: Partial<AcaoDaFazenda> = {}): AcaoDaFazenda {
  return {
    id,
    titulo: `Ação ${id}`,
    prazo: '2026-12-30',
    responsavelId: 'gerente',
    situacao: 'aberta',
    origem: 'avulsa',
    origemId: null,
    validadaEm: null,
    criadaEm: '2026-12-01T12:00:00Z',
    ...troca,
  };
}

export const VISITA_DE_TESTE: Visita = {
  id: 'visita-2',
  fazendaId: FAZENDA,
  versao: 3,
  consultorId: 'consultor_responsavel',
  dia: '2026-12-21',
  hora: '08:00',
  objetivo: 'Visita mensal',
  situacao: 'concluida',
  roteiro: [],
  kmInicial: 10,
  kmFinal: 20,
  checkinEm: CHEGADA,
  checkoutEm: '2026-12-21T15:00:00Z',
  relatorio: 'Cerca caída.\nEstoque baixo.',
  motivo: null,
  roteiroVersaoId: 'versao-1',
};

export const ULTIMA_ENTREGUE = {
  visitaId: 'visita-1',
  dia: '2026-11-21',
  encerradaEm: '2026-11-21T15:00:00Z',
  entregueEm: '2026-11-22T15:00:00Z',
  versao: 1,
};

export function fontesDeTeste(
  roteiro: ReadonlyArray<ItemDoRoteiro>,
  troca: Partial<FontesDoRelatorio> = {},
): FontesDoRelatorio {
  return {
    visita: { ...VISITA_DE_TESTE, roteiro },
    roteiro: ROTEIRO_DE_TESTE,
    guardado: null,
    fotos: [],
    acoes: [],
    pastos: [
      { id: 'p2', nome: 'Pasto 2' },
      { id: 'p7', nome: 'Pasto 7' },
    ],
    nomes: [
      { usuarioId: 'gerente', nome: 'Gerente de Teste' },
      { usuarioId: 'consultor_responsavel', nome: 'Consultora de Teste' },
    ],
    ultimaEntregue: null,
    anterior: null,
    hoje: '2026-12-21',
    ...troca,
  };
}
