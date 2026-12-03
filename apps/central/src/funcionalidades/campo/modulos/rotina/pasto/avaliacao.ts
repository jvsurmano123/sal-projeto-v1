import type { PayloadsDoCampo } from '@central/dominio';
import { lerNumero } from '../compartilhado/numeros.ts';

type Avaliacao = PayloadsDoCampo['avaliacao_pasto'];

export type RascunhoDaAvaliacao = {
  readonly pastoId: string;
  readonly condicao: Avaliacao['condicao'];
  readonly alturaCm: string;
  readonly infestacao: string;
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
  alturaCm: '',
  infestacao: '0',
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

export function payloadDaAvaliacao(avaliacao: RascunhoDaAvaliacao): Avaliacao {
  return {
    pastoId: avaliacao.pastoId,
    condicao: avaliacao.condicao,
    alturaCm: lerNumero(avaliacao.alturaCm),
    infestacao: Number(avaliacao.infestacao),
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
