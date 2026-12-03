import type { DadosDoCadastroEmMassaDaTelaDeRebanho } from '@central/aplicacao';

export type LinhaDoCadastro = {
  readonly nome: string;
  readonly cabecas: string;
  readonly pasto: string;
  readonly categoria: string;
  readonly sexo: string;
  readonly era: string;
  readonly raca: string;
  readonly peso: string;
  readonly suplemento: string;
};

export type CampoDoCadastro = keyof LinhaDoCadastro;

export const CAMPOS_DO_CADASTRO: readonly CampoDoCadastro[] = [
  'nome',
  'cabecas',
  'pasto',
  'categoria',
  'sexo',
  'era',
  'raca',
  'peso',
  'suplemento',
];

export const LINHA_VAZIA: LinhaDoCadastro = {
  nome: '',
  cabecas: '',
  pasto: '',
  categoria: '',
  sexo: '',
  era: '',
  raca: '',
  peso: '',
  suplemento: '',
};

export const LINHAS_INICIAIS: readonly LinhaDoCadastro[] = [
  {
    nome: 'Garrotes Barreiro',
    cabecas: '312',
    pasto: 'Barreiro 02',
    categoria: 'Garrote',
    sexo: 'Macho',
    era: '01/2025',
    raca: 'Nelore',
    peso: '320,5',
    suplemento: 'Proteinado 0,1%',
  },
  {
    nome: 'Novilhas recria',
    cabecas: '186',
    pasto: 'Sede 05',
    categoria: 'Novilha',
    sexo: 'Fêmea',
    era: '03/2025',
    raca: 'Nelore',
    peso: '280',
    suplemento: 'Mineral 80',
  },
  {
    nome: 'Vacas Sede',
    cabecas: '540',
    pasto: 'Sede 01',
    categoria: 'Vaca',
    sexo: 'Fêmea',
    era: '',
    raca: 'Nelore',
    peso: '450',
    suplemento: 'Mineral 80',
  },
  LINHA_VAZIA,
];

export function linhaEstaVazia(linha: LinhaDoCadastro) {
  return CAMPOS_DO_CADASTRO.every((campo) => linha[campo].trim() === '');
}

export function linhaEstaCompleta(linha: LinhaDoCadastro) {
  return [linha.nome, linha.cabecas, linha.pasto, linha.categoria, linha.sexo, linha.peso].every(
    (valor) => valor.trim() !== '',
  );
}

export function erroDoNome(
  indice: number,
  linhas: readonly LinhaDoCadastro[],
  referencia: DadosDoCadastroEmMassaDaTelaDeRebanho,
) {
  const nome = linhas[indice]?.nome.trim().toLocaleLowerCase('pt-BR') ?? '';
  if (nome === '') return undefined;
  const emUso = referencia.nomesEmUso.find((uso) => uso.nome.toLocaleLowerCase('pt-BR') === nome);
  if (emUso !== undefined) return `Nome já usado em outro lote ativo (${emUso.lote}).`;
  const repetido = linhas.some(
    (outra, posicao) => posicao < indice && outra.nome.trim().toLocaleLowerCase('pt-BR') === nome,
  );
  return repetido ? 'Nome repetido nesta lista.' : undefined;
}

export function lerDoExcel(texto: string): readonly LinhaDoCadastro[] {
  return texto
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => {
      const colunas = linha.split('\t').map((coluna) => coluna.trim());
      const coluna = (posicao: number) => colunas[posicao] ?? '';
      return {
        nome: coluna(0),
        cabecas: coluna(1),
        pasto: coluna(2),
        categoria: coluna(3),
        sexo: coluna(4),
        era: coluna(5),
        raca: coluna(6),
        peso: coluna(7),
        suplemento: coluna(8),
      };
    });
}
