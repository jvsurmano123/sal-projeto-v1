import type {
  CategoriaDoCalendarioDaTelaDePlanos,
  CelulaDoCalendarioDaTelaDePlanos,
  DadosDoCalendarioSanitarioDaTelaDePlanos,
} from '@central/aplicacao';

type Entrada = readonly [number, string, ('obrigatoria' | 'alterada' | 'erro')?, string?];

function celula(
  texto: string,
  marca?: 'obrigatoria' | 'alterada' | 'erro',
  erro?: string,
): CelulaDoCalendarioDaTelaDePlanos {
  return {
    texto,
    itens: [],
    obrigatoria: marca === 'obrigatoria' ? 'sim' : 'nao',
    alterada: marca === 'alterada' || marca === 'erro' ? 'sim' : 'nao',
    erro: erro ?? null,
  };
}

function categoria(
  cabecalho: readonly [string, string, string],
  entradas: readonly Entrada[],
): CategoriaDoCalendarioDaTelaDePlanos {
  const [id, nome, detalhe] = cabecalho;
  const celulas = Array.from({ length: 12 }, (_, indice): CelulaDoCalendarioDaTelaDePlanos | null => {
    const achada = entradas.find((entrada) => entrada[0] === indice);
    return achada === undefined ? null : celula(achada[1], achada[2], achada[3]);
  });
  return { id, nome, detalhe, celulas };
}

export const CALENDARIO_SANITARIO_DE_EXEMPLO: DadosDoCalendarioSanitarioDaTelaDePlanos = {
  ano: 2027,
  revisao: null,
  produtos: [],
  titulo: 'Calendário sanitário 2027',
  versaoPublicada: 1,
  modeloDeBase: 'Cria e recria · Centro-Oeste v4 (Padrão Máxima)',
  substitui: 'v1 de 2026',
  vigenteDesde: '30/11/2026',
  epocas: ['aguas', 'aguas', 'aguas', 'seca', 'seca', 'seca', 'seca', 'seca', 'seca', 'aguas', 'aguas', 'aguas'],
  categorias: [
    categoria(
      ['bezerras', 'Bezerras 3–8 m', '460 cab'],
      [
        [2, 'B19 · obrig.', 'obrigatoria'],
        [4, 'Clostridiose'],
        [8, 'B19 · obrig.', 'obrigatoria'],
      ],
    ),
    categoria(
      ['bezerros', 'Bezerros 0–8 m', '520 cab'],
      [
        [0, 'Clostridiose 1ª', 'alterada'],
        [1, 'Clostridiose 2ª'],
        [2, 'B19 só em fêmeas', 'erro', 'Brucelose B19 só vale para fêmeas de 3 a 8 meses.'],
        [4, 'Vermífugo', 'alterada'],
      ],
    ),
    categoria(
      ['garrotes', 'Garrotes e novilhas', '1.610 cab · 8–24 m'],
      [
        [4, 'Vermífugo'],
        [5, 'Raiva · obrig.', 'obrigatoria'],
        [6, 'Clostridiose reforço'],
        [8, 'Vermífugo', 'alterada'],
        [10, 'Vermífugo'],
      ],
    ),
    categoria(
      ['vacas', 'Vacas', '1.240 cab'],
      [
        [5, 'Vermífugo'],
        [9, 'Lepto + IBR/BVD', 'alterada'],
      ],
    ),
    categoria(
      ['touros', 'Touros', '60 cab'],
      [
        [7, 'Exame andrológico'],
        [9, 'Lepto + IBR/BVD'],
      ],
    ),
    categoria(['bois', 'Bois · terminação', '320 cab'], []),
  ],
  modelos: [
    { id: 'cria-recria-co', nome: 'Cria e recria · Centro-Oeste v4', origem: 'Padrão Máxima' },
    { id: 'ciclo-completo', nome: 'Ciclo completo · Centro-Oeste v2', origem: 'Padrão Máxima' },
    { id: 'recria-engorda', nome: 'Recria e engorda · Centro-Oeste v3', origem: 'Padrão Máxima' },
  ],
};
