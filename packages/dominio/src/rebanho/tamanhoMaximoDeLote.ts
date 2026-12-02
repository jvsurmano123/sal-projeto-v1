import type { Cabecas } from '../compartilhado/cabecas.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import {
  ehInteiroNaoNegativo,
  encontrarCampoInvalido,
  type RegraDoNumero,
  type RegrasDosCampos,
} from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

const CLASSES_DE_TAMANHO_DE_LOTE = ['bezerros', 'garrotes', 'engorda', 'bezerras', 'novilhas_vacas'] as const;

export type ClasseDeTamanhoDeLote = (typeof CLASSES_DE_TAMANHO_DE_LOTE)[number];

type LimitesPorClasse = Readonly<Record<ClasseDeTamanhoDeLote, Cabecas>>;

export type TamanhoMaximoDeLote = Marca<LimitesPorClasse, 'TamanhoMaximoDeLote'>;

export type ErroDeTamanhoMaximoDeLote = {
  readonly codigo: 'tamanho_maximo_de_lote_invalido';
  readonly classe: ClasseDeTamanhoDeLote;
  readonly informado: number;
};

const ehLimiteDeCabecas: RegraDoNumero = (informado) => ehInteiroNaoNegativo(informado) && informado > 0;

const REGRAS_DO_TAMANHO_MAXIMO: RegrasDosCampos<ClasseDeTamanhoDeLote> = CLASSES_DE_TAMANHO_DE_LOTE.map(
  (classe) => [classe, ehLimiteDeCabecas] as const,
);

export function criarTamanhoMaximoDeLote(
  informado: Readonly<Record<ClasseDeTamanhoDeLote, number>>,
): Resultado<TamanhoMaximoDeLote, ErroDeTamanhoMaximoDeLote> {
  const classe = encontrarCampoInvalido(informado, REGRAS_DO_TAMANHO_MAXIMO);
  if (classe !== undefined) {
    return falha({ codigo: 'tamanho_maximo_de_lote_invalido', classe, informado: informado[classe] });
  }
  return sucesso(
    marcar<LimitesPorClasse, 'TamanhoMaximoDeLote'>({
      bezerros: marcar<number, 'Cabecas'>(informado.bezerros),
      garrotes: marcar<number, 'Cabecas'>(informado.garrotes),
      engorda: marcar<number, 'Cabecas'>(informado.engorda),
      bezerras: marcar<number, 'Cabecas'>(informado.bezerras),
      novilhas_vacas: marcar<number, 'Cabecas'>(informado.novilhas_vacas),
    }),
  );
}
