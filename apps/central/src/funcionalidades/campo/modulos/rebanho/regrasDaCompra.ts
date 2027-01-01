import type { CategoriaDoCampo, FatoDoCampo, PacoteDoCampo } from '@central/dominio';
import { eraDeIdade, lerInteiro, lerNumero, racaNoPayload, textoOuNulo } from './apoioDoRebanho.ts';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

export type ValoresDaCompra = {
  readonly pastoId: string;
  readonly juntarId: string;
  readonly novoNome: string;
  readonly categoriaId: string;
  readonly racaId: string;
  readonly quantidade: string;
  readonly peso: string;
  readonly idade: string;
  readonly gta: string;
};

export const COMPRA_INICIAL: ValoresDaCompra = {
  pastoId: '',
  juntarId: '',
  novoNome: '',
  categoriaId: '',
  racaId: '',
  quantidade: '',
  peso: '',
  idade: '',
  gta: '',
};

export type SituacaoDaCompra = {
  readonly categoria: CategoriaDoCampo | undefined;
  readonly cabecas: number | null;
  readonly meses: number | null;
  readonly pesoMedio: number | null;
  readonly oQueFalta: string | undefined;
};

function faltaDoDestino(valores: ValoresDaCompra): string | undefined {
  if (valores.pastoId === '') return 'Escolha o pasto de destino';
  if (valores.juntarId !== '') return undefined;
  return valores.novoNome.trim() === '' ? 'Dê um nome ao lote novo' : faltaEncurtar(valores.novoNome);
}

function faltaDosAnimais(situacao: Omit<SituacaoDaCompra, 'oQueFalta'>, valores: ValoresDaCompra) {
  const { categoria, cabecas, meses, pesoMedio } = situacao;
  if (categoria === undefined) return 'Escolha a categoria';
  if (cabecas === null || cabecas <= 0) return 'Informe a quantidade';
  if (meses === null || meses < 0) return 'Informe a idade em meses';
  const invalido = valores.peso.trim() !== '' && (pesoMedio === null || pesoMedio <= 0);
  return invalido ? 'Peso médio inválido' : undefined;
}

export function categoriasDaCompra(foto: PacoteDoCampo): ReadonlyArray<CategoriaDoCampo> {
  return foto.categorias.filter(({ sexo }) => sexo !== null);
}

export function situacaoDaCompra(foto: PacoteDoCampo, valores: ValoresDaCompra): SituacaoDaCompra {
  const base = {
    categoria: categoriasDaCompra(foto).find(({ id }) => id === valores.categoriaId),
    cabecas: lerInteiro(valores.quantidade),
    meses: lerInteiro(valores.idade),
    pesoMedio: lerNumero(valores.peso),
  };
  return {
    ...base,
    oQueFalta: faltaDoDestino(valores) ?? faltaDosAnimais(base, valores) ?? faltaEncurtar(valores.gta),
  };
}

export function fatoDaCompra(foto: PacoteDoCampo, hoje: string, valores: ValoresDaCompra): FatoDoCampo | null {
  const { categoria, cabecas, meses, pesoMedio } = situacaoDaCompra(foto, valores);
  if (categoria?.sexo == null || cabecas === null || meses === null) return null;
  const juntando = valores.juntarId !== '';
  return {
    tipo: 'compra',
    payload: {
      loteId: juntando ? valores.juntarId : null,
      novoNome: juntando ? null : valores.novoNome.trim(),
      pastoId: valores.pastoId,
      linhas: [
        {
          categoriaId: categoria.id,
          sexo: categoria.sexo,
          era: eraDeIdade(hoje, meses),
          ...racaNoPayload(foto, valores.racaId),
          cabecas,
          pesoMedioKg: pesoMedio,
        },
      ],
      gta: textoOuNulo(valores.gta),
    },
  };
}
