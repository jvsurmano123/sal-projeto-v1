import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/campo/modulos/rotina';

export function rotasDoRotina(): RouteObject[] {
  return [
    { path: 'pasto', ...telaSobDemanda(`${BASE}/pasto/TelaMenuDoPasto.tsx`, 'TelaMenuDoPasto') },
    { path: 'pasto/avaliacao', ...telaSobDemanda(`${BASE}/pasto/TelaAvaliacaoDePasto.tsx`, 'TelaAvaliacaoDePasto') },
    { path: 'pasto/chuva', ...telaSobDemanda(`${BASE}/pasto/TelaChuva.tsx`, 'TelaChuva') },
    { path: 'pasto/vedacao', ...telaSobDemanda(`${BASE}/pasto/TelaVedacao.tsx`, 'TelaVedacao') },
    { path: 'sanitario', ...telaSobDemanda(`${BASE}/sanitario/TelaSanitario.tsx`, 'TelaSanitario') },
    { path: 'tratos', ...telaSobDemanda(`${BASE}/tratos/TelaTratos.tsx`, 'TelaTratos') },
    { path: 'acoes', ...telaSobDemanda(`${BASE}/acoes/TelaAcoes.tsx`, 'TelaAcoes') },
    { path: 'voz', ...telaSobDemanda(`${BASE}/voz/TelaDaVoz.tsx`, 'TelaDaVoz') },
    { path: 'como-fazer', ...telaSobDemanda(`${BASE}/comoFazer/TelaComoFazer.tsx`, 'TelaComoFazer') },
  ];
}
