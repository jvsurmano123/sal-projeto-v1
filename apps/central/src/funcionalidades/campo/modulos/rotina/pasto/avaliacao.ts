import type { PayloadsDoCampo } from '@central/dominio';
import { lerNumero } from '../compartilhado/numeros.ts';
import { faltaEncurtar } from '../../../componentes/limiteDoTexto.ts';

type Avaliacao = PayloadsDoCampo['avaliacao_pasto'];

export type RascunhoDaAvaliacao = {
  readonly pastoId: string;
  readonly condicao: Avaliacao['condicao'];
  readonly capim: string;
  readonly alturaCm: string;
  readonly infestacao: string;
  readonly tipoInvasoras: string;
  readonly areaInvasorasPct: string;
  readonly invasoras: string;
  readonly perfilInvasoras: Avaliacao['perfilInvasoras'];
  readonly soloExpostoPct: string;
  readonly cupins: Avaliacao['cupins'];
  readonly erosao: Avaliacao['erosao'];
  readonly cerca: Avaliacao['cerca'];
  readonly cocho: Avaliacao['cocho'];
  readonly aguada: Avaliacao['aguada'];
  readonly agricultura: string;
};

export const AVALIACAO_VAZIA: RascunhoDaAvaliacao = {
  pastoId: '',
  condicao: 'regular',
  capim: '',
  alturaCm: '',
  infestacao: '0',
  tipoInvasoras: '',
  areaInvasorasPct: '',
  invasoras: '',
  perfilInvasoras: null,
  soloExpostoPct: '',
  cupins: 'nenhum',
  erosao: 'nenhuma',
  cerca: 'boa',
  cocho: 'bom',
  aguada: 'boa',
  agricultura: '',
};

type ChaveDeEscolha = 'cupins' | 'erosao' | 'cerca' | 'cocho' | 'aguada';

type GrupoDeEscolha<C extends ChaveDeEscolha> = {
  readonly campo: C;
  readonly rotulo: string;
  readonly opcoes: ReadonlyArray<{ readonly valor: RascunhoDaAvaliacao[C]; readonly rotulo: string }>;
};

const BOM_REGULAR_RUIM = <C extends 'cerca' | 'aguada'>(campo: C, rotulo: string): GrupoDeEscolha<C> => ({
  campo,
  rotulo,
  opcoes: [
    { valor: 'boa', rotulo: 'Boa' },
    { valor: 'regular', rotulo: 'Regular' },
    { valor: 'ruim', rotulo: 'Ruim' },
  ],
});

export const GRUPOS_DO_SOLO = [
  {
    campo: 'cupins',
    rotulo: 'Cupins',
    opcoes: [
      { valor: 'nenhum', rotulo: 'Nenhum' },
      { valor: 'pouco', rotulo: 'Poucos' },
      { valor: 'muito', rotulo: 'Muitos' },
    ],
  } satisfies GrupoDeEscolha<'cupins'>,
  {
    campo: 'erosao',
    rotulo: 'Erosão',
    opcoes: [
      { valor: 'nenhuma', rotulo: 'Não' },
      { valor: 'pouca', rotulo: 'Pouca' },
      { valor: 'muita', rotulo: 'Muita' },
    ],
  } satisfies GrupoDeEscolha<'erosao'>,
];

export const GRUPOS_DA_ESTRUTURA = [
  BOM_REGULAR_RUIM('cerca', 'Cerca'),
  {
    campo: 'cocho',
    rotulo: 'Cocho',
    opcoes: [
      { valor: 'bom', rotulo: 'Bom' },
      { valor: 'regular', rotulo: 'Regular' },
      { valor: 'ruim', rotulo: 'Ruim' },
    ],
  } satisfies GrupoDeEscolha<'cocho'>,
  BOM_REGULAR_RUIM('aguada', 'Aguada'),
];

function textoOuNulo(texto: string): string | null {
  return texto.trim() === '' ? null : texto.trim();
}

export function oQueFaltaNaAvaliacao(avaliacao: RascunhoDaAvaliacao): string | undefined {
  const { pastoId, capim, tipoInvasoras, invasoras, agricultura } = avaliacao;
  return pastoId === '' ? 'Escolha o pasto' : faltaEncurtar(capim, tipoInvasoras, invasoras, agricultura);
}

export function epocaDoAno(dia: string): 'águas' | 'seca' {
  const mes = Number(dia.slice(5, 7));
  return mes >= 10 || mes <= 3 ? 'águas' : 'seca';
}

export function payloadDaAvaliacao(avaliacao: RascunhoDaAvaliacao): Avaliacao {
  return {
    pastoId: avaliacao.pastoId,
    condicao: avaliacao.condicao,
    capim: textoOuNulo(avaliacao.capim),
    alturaCm: lerNumero(avaliacao.alturaCm),
    infestacao: Number(avaliacao.infestacao),
    tipoInvasoras: textoOuNulo(avaliacao.tipoInvasoras),
    areaInvasorasPct: lerNumero(avaliacao.areaInvasorasPct),
    soloExpostoPct: lerNumero(avaliacao.soloExpostoPct),
    invasoras: textoOuNulo(avaliacao.invasoras),
    perfilInvasoras: avaliacao.perfilInvasoras,
    cupins: avaliacao.cupins,
    erosao: avaliacao.erosao,
    cerca: avaliacao.cerca,
    cocho: avaliacao.cocho,
    aguada: avaliacao.aguada,
    agricultura: textoOuNulo(avaliacao.agricultura),
    observacao: null,
  };
}
