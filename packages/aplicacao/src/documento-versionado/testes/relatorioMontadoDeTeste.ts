import {
  falha,
  sucesso,
  type EntregaDaVisita,
  type FotoDaVisita,
  type ItemDoRoteiro,
  type RelatorioLido,
  type RoteiroPublicado,
  type Visita,
} from '@central/dominio';
import { FAZENDA_DA_ENTREGA } from '../../testes/entregaExemplo.ts';
import { CONSULTOR_RESPONSAVEL, FAZENDA_EXEMPLO } from '../../testes/fazendaExemplo.ts';
import type {
  EntregaDoRelatorio,
  EntregaDoRelatorioMontado,
  FotoAberta,
  RelatorioMontadoNaEntrega,
} from '../entrega.ts';
import type { ArquivoDosRelatoriosMontados } from '../portas.ts';

const CHEGADA = '2026-12-04T12:00:00Z';

export const VISITA_ID = '0190f3a2-7c4e-7a10-9b1d-00000000b001';

export const ROTEIRO: RoteiroPublicado = {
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
          { ...perguntaDeTeste('limpo'), medida: null },
          { ...perguntaDeTeste('espaco'), medida: { forma: 'numero', unidade: 'cm', alvo: null } },
        ],
      },
    ],
  },
};

function perguntaDeTeste(id: string) {
  return {
    id,
    pergunta: `Pergunta de ${id}`,
    tipo: 'Ok · Atenção · Problema',
    detalheDoTipo: 'Ok · Atenção · Problema',
    marca: '',
    sugereAcao: 'nao' as const,
    fotoObrigatoria: 'nao' as const,
    recomendacaoLigada: '',
  };
}

export function itemDeTeste(itemId: string, troca: Partial<ItemDoRoteiro> = {}): ItemDoRoteiro {
  return {
    item: '',
    resposta: 'problema',
    observacao: '',
    doCelular: { itemId, fotoRef: null, em: CHEGADA },
    ...troca,
  };
}

export const VISITA: Visita = {
  id: VISITA_ID,
  fazendaId: FAZENDA_EXEMPLO.id,
  versao: 3,
  consultorId: CONSULTOR_RESPONSAVEL.id,
  dia: '2026-12-04',
  hora: '08:00',
  objetivo: 'Visita mensal de dezembro',
  situacao: 'concluida',
  roteiro: [itemDeTeste('limpo')],
  kmInicial: 10,
  kmFinal: 20,
  checkinEm: CHEGADA,
  checkoutEm: '2026-12-04T19:45:00Z',
  relatorio: 'Rever a cerca.',
  motivo: null,
  roteiroVersaoId: 'versao-1',
};

export function fotoDeTeste(id: string, troca: Partial<FotoDaVisita> = {}): FotoDaVisita {
  return {
    id,
    eventoId: `evento-${id}`,
    tipoDoEvento: 'roteiro_item',
    itemId: 'limpo',
    caminho: `original/${id}.jpg`,
    ...troca,
  };
}

export function lidoDeTeste(
  troca: Partial<RelatorioLido['fontes']> = {},
  entregas: ReadonlyArray<EntregaDaVisita> = [],
): RelatorioLido {
  return {
    entregas,
    fontes: {
      visita: VISITA,
      roteiro: ROTEIRO,
      guardado: null,
      fotos: [],
      acoes: [],
      pastos: [],
      nomes: [{ usuarioId: CONSULTOR_RESPONSAVEL.id, nome: 'Consultora de Teste' }],
      ultimaEntregue: null,
      anterior: null,
      ...troca,
    },
  };
}

const BASE_HEXADECIMAL = 16;
const DIGITOS_DO_LADO = 4;
const BYTES_DO_JPEG = 64;
const PDF_PEQUENO = 8;

function bytesDoHexadecimal(texto: string): ReadonlyArray<number> {
  return (texto.match(/../g) ?? []).map((par) => Number.parseInt(par, BASE_HEXADECIMAL));
}

function lado(valor: number): string {
  return valor.toString(BASE_HEXADECIMAL).padStart(DIGITOS_DO_LADO, '0');
}

export function jpegDeTeste(largura: number, altura: number, bytes = BYTES_DO_JPEG): Uint8Array {
  const jpeg = new Uint8Array(bytes);
  const fim = bytesDoHexadecimal('ffd9');
  jpeg.set(bytesDoHexadecimal(`ffd8ffc0001108${lado(altura)}${lado(largura)}03`));
  jpeg.set(fim, bytes - fim.length);
  return jpeg;
}

export function criarGeradorDoRelatorioMontadoEmMemoria(bytes = PDF_PEQUENO) {
  const relatorios: Array<RelatorioMontadoNaEntrega> = [];
  return {
    relatorios,
    gerar: (relatorio: RelatorioMontadoNaEntrega) => {
      relatorios.push(relatorio);
      return Promise.resolve(new Uint8Array(bytes));
    },
  };
}

export function criarFotosEmMemoria(iniciais: ReadonlyArray<FotoAberta> = []) {
  const guardadas = new Map(iniciais.map((foto) => [foto.id, foto]));
  return {
    abrir: (_chave: object, fotos: ReadonlyArray<{ readonly id: string }>) =>
      Promise.resolve(fotos.flatMap(({ id }) => guardadas.get(id) ?? [])),
  };
}

export function criarArquivoDosRelatoriosMontadosEmMemoria(conflito: 'sem_conflito' | 'com_conflito' = 'sem_conflito') {
  const registradas: Array<EntregaDoRelatorioMontado> = [];
  const comArquivo = (entrega: EntregaDoRelatorioMontado): EntregaDoRelatorio => ({
    ...entrega,
    arquivo: { caminho: `${entrega.fazendaId}/${entrega.id}.pdf`, sha256: 'resumo', bytes: PDF_PEQUENO },
  });
  const arquivo: ArquivoDosRelatoriosMontados = {
    ultima: () => Promise.resolve(registradas.map(comArquivo).at(-1)),
    registrar: (entrega) => {
      if (conflito === 'com_conflito') return Promise.resolve(falha({ codigo: 'registro_desatualizado' }));
      registradas.push(entrega);
      return Promise.resolve(sucesso(comArquivo(entrega)));
    },
  };
  return { ...arquivo, registradas };
}

export function entregasCongeladas(
  registradas: ReadonlyArray<EntregaDoRelatorioMontado>,
): ReadonlyArray<EntregaDaVisita> {
  return registradas.map(({ id, visitaId, numero, entregueEm, relatorio }) => ({
    entregaId: id,
    visitaId,
    versao: numero,
    entregueEm: new Date(entregueEm).toISOString(),
    caminho: `${id}.pdf`,
    relatorio,
  }));
}

export const FAZENDA_DO_TESTE = FAZENDA_DA_ENTREGA;
