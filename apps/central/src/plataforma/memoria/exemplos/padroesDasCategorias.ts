import type {
  CategoriaAnimal,
  CategoriasDeExemplo,
  FatoresDeExemplo,
} from '../../../funcionalidades/padroes-maxima/portas.ts';

function categoria(base: Omit<CategoriaAnimal, 'pesoOriginal' | 'uaOriginal' | 'consumoOriginal'>): CategoriaAnimal {
  return {
    ...base,
    pesoOriginal: base.pesoDeReferencia,
    uaOriginal: base.uaPorCabeca,
    consumoOriginal: base.consumoPercentualDoPv,
  };
}

export const categoriasDeExemplo: CategoriasDeExemplo = {
  documento: {
    versaoPublicada: 7,
    baseadoEm: 'v7 (publicada 02/10/2026)',
    modoInicial: 'rascunho',
    alteracoesIniciais: 0,
    detalhe: 'editando: Antônio Teles',
  },
  consumoMaximoPercentualDoPv: 3.5,
  editando: 'Antônio Teles',
  categorias: [
    categoria({
      id: 'bezerro',
      nome: 'Bezerro(a)',
      sexo: 'M/F',
      idade: '0 a 8',
      pesoDeReferencia: 160,
      pesoEstimado: 'sim',
      uaPorCabeca: 0.35,
      consumoPercentualDoPv: 2,
      passaASer: 'Garrote / Novilha aos 8',
    }),
    {
      ...categoria({
        id: 'garrote',
        nome: 'Garrote',
        sexo: 'M',
        idade: '8 a 24',
        pesoDeReferencia: 300,
        pesoEstimado: 'nao',
        uaPorCabeca: 0.67,
        consumoPercentualDoPv: 2.3,
        passaASer: 'Boi magro aos 24',
      }),
      pesoOriginal: 270,
    },
    {
      ...categoria({
        id: 'novilha',
        nome: 'Novilha',
        sexo: 'F',
        idade: '8 a 30',
        pesoDeReferencia: 280,
        pesoEstimado: 'nao',
        uaPorCabeca: 0.62,
        consumoPercentualDoPv: 2.2,
        passaASer: 'Vaca aos 30 ou no 1º parto',
      }),
      uaOriginal: 0.6,
    },
    {
      ...categoria({
        id: 'boi-magro',
        nome: 'Boi magro',
        sexo: 'M',
        idade: '24 a 36',
        pesoDeReferencia: 390,
        pesoEstimado: 'nao',
        uaPorCabeca: 0.87,
        consumoPercentualDoPv: 12,
        passaASer: '—',
      }),
      consumoOriginal: 2.4,
    },
    categoria({
      id: 'vaca',
      nome: 'Vaca',
      sexo: 'F',
      idade: '30 +',
      pesoDeReferencia: 450,
      pesoEstimado: 'nao',
      uaPorCabeca: 1,
      consumoPercentualDoPv: 2,
      passaASer: '—',
    }),
    categoria({
      id: 'touro',
      nome: 'Touro',
      sexo: 'M',
      idade: '24 +',
      pesoDeReferencia: 750,
      pesoEstimado: 'nao',
      uaPorCabeca: 1.67,
      consumoPercentualDoPv: 1.8,
      passaASer: '—',
    }),
  ],
  versoes: [
    { versao: 8, situacao: 'rascunho', detalhe: '3 alterações · Antônio', quando: 'hoje' },
    {
      versao: 7,
      situacao: 'em_uso',
      detalhe: '02/10/2026 · 63 planos · "Novilha vira vaca no 1º parto"',
      quando: 'Publicado',
    },
    { versao: 6, situacao: 'anterior', detalhe: '14/05/2026 · 12 planos ainda usam', quando: '' },
    { versao: 5, situacao: 'anterior', detalhe: '03/01/2026 · nenhum plano', quando: '' },
  ],
  aoPublicar: { fazendasRecalculadas: 148, planosMantidos: 63, consultoresAvisados: 14, versaoAnterior: 7 },
};

export const fatoresDeExemplo: FatoresDeExemplo = {
  documento: {
    versaoPublicada: 3,
    baseadoEm: 'v3',
    modoInicial: 'rascunho',
    alteracoesIniciais: 0,
    detalhe: '',
  },
  fatores: [
    { escore: 1, rotulo: 'muito magro', fator: 1.15, fatorOriginal: 1.15 },
    { escore: 2, rotulo: 'magro', fator: 1.08, fatorOriginal: 1.1 },
    { escore: 3, rotulo: 'bom', fator: 1, fatorOriginal: 1 },
    { escore: 4, rotulo: 'gordo', fator: 0.95, fatorOriginal: 0.95 },
    { escore: 5, rotulo: 'muito gordo', fator: 0.9, fatorOriginal: 0.9 },
  ],
  tolerancias: [
    {
      id: 'mineral-80',
      suplemento: 'Mineral 80 (seca)',
      minimo: 60,
      minimoOriginal: 60,
      maximo: 120,
      maximoOriginal: 120,
      observacao: '—',
    },
    {
      id: 'proteinado',
      suplemento: 'Proteinado 0,1 % PV',
      minimo: 250,
      minimoOriginal: 250,
      maximo: 600,
      maximoOriginal: 500,
      observacao: 'Usado na validação da T-511',
    },
    {
      id: 'proteico-energetico',
      suplemento: 'Proteico-energético 0,3 %',
      minimo: 900,
      minimoOriginal: 900,
      maximo: 800,
      maximoOriginal: 1200,
      observacao: 'Máx. menor que o mín.',
    },
  ],
};
