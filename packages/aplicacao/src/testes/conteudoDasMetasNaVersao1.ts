import type { ConteudoDasMetas } from '@central/dominio';

export const METAS: ConteudoDasMetas = {
  tipo: 'metas',
  indicadores: [
    {
      id: 'gmd',
      nome: 'GMD',
      unidade: 'kg/cab/dia',
      logica: 'Maior é melhor',
      grupo: 'nucleo',
      faixas: [
        {
          estado: 'danger',
          texto: 'Crítico < 80%',
          peso: 20,
        },
        {
          estado: 'warning',
          texto: 'Atenção 80–99%',
          peso: 20,
        },
        {
          estado: 'ok',
          texto: 'Na meta ≥ 100%',
          peso: 60,
        },
      ],
    },
    {
      id: 'mortalidade',
      nome: 'Mortalidade',
      unidade: '% ao ano',
      logica: 'Menor é melhor',
      grupo: 'nucleo',
      faixas: [
        {
          estado: 'ok',
          texto: 'Na meta ≤ 100%',
          peso: 45,
        },
        {
          estado: 'warning',
          texto: 'Atenção até 150%',
          peso: 25,
        },
        {
          estado: 'danger',
          texto: 'Crítico > 150%',
          peso: 30,
        },
      ],
    },
    {
      id: 'consumo',
      nome: 'Consumo de suplemento',
      unidade: 'g/cab/dia vs PAN',
      logica: 'Perto é melhor',
      grupo: 'nucleo',
      faixas: [
        {
          estado: 'danger',
          texto: '< 75%',
          peso: 20,
        },
        {
          estado: 'warning',
          texto: '75–89%',
          peso: 15,
        },
        {
          estado: 'ok',
          texto: '90–110%',
          peso: 30,
        },
        {
          estado: 'warning',
          texto: '111–125%',
          peso: 15,
        },
        {
          estado: 'danger',
          texto: '> 125%',
          peso: 20,
        },
      ],
    },
    {
      id: 'lotacao',
      nome: 'Taxa de lotação',
      unidade: 'UA/ha vs capacidade',
      logica: 'Perto é melhor',
      grupo: 'nucleo',
      faixas: [
        {
          estado: 'warning',
          texto: '< 70% subpastejo',
          peso: 25,
        },
        {
          estado: 'ok',
          texto: '70–100%',
          peso: 45,
        },
        {
          estado: 'danger',
          texto: '> 100% superlotado',
          peso: 30,
        },
      ],
    },
  ],
};
