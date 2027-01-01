import type { FatoDoCampo, PacoteDoCampo, SexoDoAnimal } from '@central/dominio';
import { lerInteiro, racaNoPayload, textoOuNulo } from './apoioDoRebanho.ts';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

export type LinhaDeNascimento = {
  readonly chave: number;
  readonly sexo: SexoDoAnimal;
  readonly racaId: string;
  readonly cabecas: string;
};

export type ValoresDoNascimento = {
  readonly loteId: string;
  readonly linhas: ReadonlyArray<LinhaDeNascimento>;
  readonly proxima: number;
  readonly observacao: string;
};

export function linhaEmBranco(chave: number): LinhaDeNascimento {
  return { chave, sexo: 'macho', racaId: '', cabecas: '' };
}

export const NASCIMENTO_INICIAL: ValoresDoNascimento = {
  loteId: '',
  linhas: [linhaEmBranco(0)],
  proxima: 1,
  observacao: '',
};

export function totalDosNascidos(valores: ValoresDoNascimento): number {
  return valores.linhas.reduce((soma, { cabecas }) => soma + (lerInteiro(cabecas) ?? 0), 0);
}

export function oQueFaltaNoNascimento(valores: ValoresDoNascimento): string | undefined {
  if (valores.loteId === '') return 'Escolha o lote das mães';
  const invalida = valores.linhas.some(({ cabecas }) => (lerInteiro(cabecas) ?? 0) <= 0);
  return invalida ? 'Informe a quantidade' : faltaEncurtar(valores.observacao);
}

export function fatoDoNascimento(foto: PacoteDoCampo, valores: ValoresDoNascimento): FatoDoCampo {
  return {
    tipo: 'nascimento',
    payload: {
      loteId: valores.loteId,
      linhas: valores.linhas.map((linha) => ({
        sexo: linha.sexo,
        ...racaNoPayload(foto, linha.racaId),
        cabecas: lerInteiro(linha.cabecas) ?? 0,
      })),
      observacao: textoOuNulo(valores.observacao),
    },
  };
}

export function sexoDoValor(valor: string): SexoDoAnimal {
  return valor === 'femea' ? 'femea' : 'macho';
}
