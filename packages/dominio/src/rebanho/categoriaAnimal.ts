import { marcar, type Marca } from '../compartilhado/marca.ts';
import { ehPositivo, encontrarCampoInvalido, type RegrasDosCampos } from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { ClasseDeTamanhoDeLote } from './tamanhoMaximoDeLote.ts';

export const CATEGORIAS_ANIMAIS = [
  'bezerro_mamando',
  'bezerra_mamando',
  'bezerro_desmamado',
  'bezerra_desmamada',
  'garrote',
  'tourinho',
  'novilha',
  'boi_magro',
  'novilha_erada',
  'boi_terminacao',
  'vaca_solteira',
  'vaca_prenhe',
  'vaca_com_cria',
  'primipara',
  'vaca_descarte',
  'touro',
  'touro_descarte',
  'rufiao',
] as const;

export type CategoriaAnimal = (typeof CATEGORIAS_ANIMAIS)[number];

export const CATEGORIA_A_REVISAR = 'a_revisar';

export type CategoriaDoLote = CategoriaAnimal | typeof CATEGORIA_A_REVISAR;

const CLASSE_DA_CATEGORIA: Readonly<Record<CategoriaAnimal, ClasseDeTamanhoDeLote>> = {
  bezerro_mamando: 'bezerros',
  bezerro_desmamado: 'bezerros',
  garrote: 'garrotes',
  tourinho: 'garrotes',
  boi_magro: 'engorda',
  boi_terminacao: 'engorda',
  touro: 'engorda',
  touro_descarte: 'engorda',
  rufiao: 'engorda',
  bezerra_mamando: 'bezerras',
  bezerra_desmamada: 'bezerras',
  novilha: 'novilhas_vacas',
  novilha_erada: 'novilhas_vacas',
  vaca_solteira: 'novilhas_vacas',
  vaca_prenhe: 'novilhas_vacas',
  vaca_com_cria: 'novilhas_vacas',
  primipara: 'novilhas_vacas',
  vaca_descarte: 'novilhas_vacas',
};

export function classeDaCategoria(categoria: CategoriaAnimal): ClasseDeTamanhoDeLote {
  return CLASSE_DA_CATEGORIA[categoria];
}

export type UaDeReferenciaInformada = Readonly<Record<CategoriaAnimal, number>>;

export type TabelaDeUaDeReferencia = Marca<UaDeReferenciaInformada, 'TabelaDeUaDeReferencia'>;

export type ErroDeTabelaDeUaDeReferencia = {
  readonly codigo: 'ua_de_referencia_invalida';
  readonly categoria: CategoriaAnimal;
  readonly informado: number;
};

const REGRAS_DA_UA_DE_REFERENCIA: RegrasDosCampos<CategoriaAnimal> = CATEGORIAS_ANIMAIS.map(
  (categoria) => [categoria, ehPositivo] as const,
);

export function criarTabelaDeUaDeReferencia(
  informado: UaDeReferenciaInformada,
): Resultado<TabelaDeUaDeReferencia, ErroDeTabelaDeUaDeReferencia> {
  const categoria = encontrarCampoInvalido(informado, REGRAS_DA_UA_DE_REFERENCIA);
  if (categoria !== undefined) {
    return falha({ codigo: 'ua_de_referencia_invalida', categoria, informado: informado[categoria] });
  }
  return sucesso(marcar<UaDeReferenciaInformada, 'TabelaDeUaDeReferencia'>({ ...informado }));
}
