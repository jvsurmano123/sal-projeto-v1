import type { LeitorPastagem } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { AREAS_E_CHUVA_DE_EXEMPLO } from './pastagem/chuva.ts';
import { PASTOS_DE_EXEMPLO } from './pastagem/pastos.ts';
import { TRATOS_DE_EXEMPLO } from './pastagem/tratos.ts';

export const pastagemDeExemplo: LeitorPastagem = {
  mapa: () =>
    Promise.resolve(
      sucesso({
        origem: 'exemplo',
        conteudo: {
          mapaBase: {
            urlDosTiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            atribuicao: '&copy; OpenStreetMap contributors',
            zoomMinimo: 2,
            zoomMaximo: 19,
          },
          dadosDe: 'Dados de hoje, 07:12',
          avaliacoesDe: 'avaliações de pasto de 18/11/2026',
          mapaOffline: { baixadoEm: '28/11', tamanho: '46 MB' },
          epocaDoSuporte: 'época seca',
          pastos: PASTOS_DE_EXEMPLO,
        },
      }),
    ),
  tratos: () => Promise.resolve(sucesso({ origem: 'exemplo', conteudo: TRATOS_DE_EXEMPLO })),
  areasEChuva: () => Promise.resolve(sucesso({ origem: 'exemplo', conteudo: AREAS_E_CHUVA_DE_EXEMPLO })),
  analise: () =>
    Promise.resolve(
      sucesso({
        origem: 'exemplo',
        conteudo: { pastos: PASTOS_DE_EXEMPLO, faixasDaEficiencia: { boa: 80, media: 60 } },
      }),
    ),
};
