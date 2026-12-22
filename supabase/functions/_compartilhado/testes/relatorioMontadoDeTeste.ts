import type { FazendaDaEntrega, RelatorioMontadoNaEntrega } from '@central/aplicacao';
import { esquemaDasFontesDoRelatorio } from '@central/contratos';
import { montarRelatorio, relatorioParaOCliente } from '@central/dominio';
import { fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';

export const FAZENDA_DO_RELATORIO = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
export const VISITA_DO_RELATORIO = '0190f3a2-7c4e-7a10-9b1d-00000000b001';
export const CONSULTORA = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
export const VERSAO_DO_ROTEIRO = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
export const CONCLUIDA_EM = '2026-12-04T19:45:00Z';

export function fotoNumero(numero: number): string {
  return `0190f3a2-7c4e-7a10-9b1d-${String(numero).padStart(12, '0')}`;
}

function pergunta(id: string, texto: string, medida: object | null = null) {
  return {
    id,
    pergunta: texto,
    tipo: 'Ok · Atenção · Problema',
    detalheDoTipo: '',
    marca: '',
    sugereAcao: 'nao',
    fotoObrigatoria: 'nao',
    recomendacaoLigada: '',
    medida,
  };
}

export const ROTEIRO_NO_BANCO = {
  versaoId: VERSAO_DO_ROTEIRO,
  numero: 1,
  publicadoEm: '2026-11-01T12:00:00Z',
  vigenteDesde: '2026-11-01',
  conteudo: {
    tipo: 'roteiro_visita',
    tiposDeResposta: [],
    secoes: [
      {
        id: 'cocho',
        titulo: 'Cocho',
        itens: [
          pergunta('cocho-limpo', 'Cocho limpo e coberto'),
          pergunta('espaco', 'Espaço de cocho', {
            forma: 'numero',
            unidade: 'cm',
            alvo: { sentido: 'minimo', valor: 30 },
          }),
        ],
      },
      {
        id: 'agua',
        titulo: 'Água',
        itens: [pergunta('bebedouro', 'Bebedouro limpo'), pergunta('sombra', 'Sombra para o lote')],
      },
    ],
  },
};

export function respostaDoCelular(itemId: string, situacao: 'ok' | 'atencao' | 'problema', troca: object = {}) {
  return { itemId, situacao, fotoRef: null, em: '2026-12-04T13:00:00.000Z', ...troca };
}

export const VISITA_NO_BANCO = {
  id: VISITA_DO_RELATORIO,
  fazenda_id: FAZENDA_DO_RELATORIO,
  versao: 6,
  consultor_id: CONSULTORA,
  dia: '2026-12-04',
  hora: '08:30',
  objetivo: 'Visita mensal de dezembro',
  situacao: 'concluida',
  roteiro: [
    respostaDoCelular('cocho-limpo', 'problema', { observacao: 'Sobra no cocho da Mata 2' }),
    respostaDoCelular('espaco', 'atencao', { medidas: [{ pastoId: null, valor: 25 }] }),
    respostaDoCelular('bebedouro', 'ok'),
    respostaDoCelular('sombra', 'ok'),
  ] as ReadonlyArray<object>,
  km_inicial: 100,
  km_final: 180,
  checkin_em: '2026-12-04T12:30:00Z',
  checkout_em: CONCLUIDA_EM,
  relatorio: 'Cocho da Mata 2 com sobra.\nRever a cerca do Veredão.',
  motivo: null,
  roteiro_versao_id: VERSAO_DO_ROTEIRO,
};

export function fotoNoBanco(id: string, itemId: string | null = 'cocho-limpo', tipoDoEvento = 'roteiro_item') {
  return { id, eventoId: `evento-${id}`, tipoDoEvento, itemId, caminho: `${FAZENDA_DO_RELATORIO}/evento/${id}.jpg` };
}

export function acaoNoBanco(id: string, troca: object = {}) {
  return {
    id,
    titulo: `Combinado ${id}`,
    prazo: '2026-12-30',
    responsavelId: CONSULTORA,
    situacao: 'aberta',
    origem: 'visita',
    origemId: VISITA_DO_RELATORIO,
    validadaEm: null,
    criadaEm: '2026-12-04T13:10:00Z',
    ...troca,
  };
}

export function fontesNoBanco(troca: object = {}) {
  return {
    visita: VISITA_NO_BANCO,
    relatorio: null,
    fotos: [],
    acoes: [acaoNoBanco('acao-1')],
    pastos: [],
    nomes: [{ usuarioId: CONSULTORA, nome: 'Renata Alves' }],
    ultimaEntregue: null,
    roteiros: [ROTEIRO_NO_BANCO],
    entregas: [],
    ...troca,
  };
}

export const FAZENDA_NO_PDF: FazendaDaEntrega = {
  nome: 'Fazenda Boa Vista',
  cliente: 'Agropecuária Santa Luzia',
  municipio: 'Cuiabá',
  uf: 'MT',
  fuso: fusoDeTeste('America/Cuiaba'),
};

export function relatorioNoPdf(
  fontes: object = fontesNoBanco(),
  troca: Partial<RelatorioMontadoNaEntrega> = {},
): RelatorioMontadoNaEntrega {
  const lidas = esquemaDasFontesDoRelatorio.parse(fontes).fontes;
  return {
    relatorio: relatorioParaOCliente(montarRelatorio({ ...lidas, hoje: '2026-12-05' })),
    fazenda: FAZENDA_NO_PDF,
    concluidaEm: instanteDeTeste(CONCLUIDA_EM),
    numero: 2,
    geradoEm: instanteDeTeste('2026-12-05T13:00:00Z'),
    comentario: null,
    fotos: [],
    ...troca,
  };
}

function bytesDoPar(valor: number): ReadonlyArray<number> {
  return [Math.floor(valor / 256), valor % 256];
}

export function jpegDeTeste(largura: number, altura: number, bytes = 64): Uint8Array {
  const jpeg = new Uint8Array(bytes);
  jpeg.set([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, ...bytesDoPar(altura), ...bytesDoPar(largura), 3]);
  jpeg.set([0xff, 0xd9], bytes - 2);
  return jpeg;
}
