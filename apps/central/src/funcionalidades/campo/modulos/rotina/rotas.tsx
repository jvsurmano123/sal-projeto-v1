import type { RouteObject } from 'react-router';
import { TelaAcoes } from './acoes/TelaAcoes.tsx';
import { TelaComoFazer } from './comoFazer/TelaComoFazer.tsx';
import { TelaAvaliacaoDePasto } from './pasto/TelaAvaliacaoDePasto.tsx';
import { TelaChuva } from './pasto/TelaChuva.tsx';
import { TelaMenuDoPasto } from './pasto/TelaMenuDoPasto.tsx';
import { TelaVedacao } from './pasto/TelaVedacao.tsx';
import { TelaSanitario } from './sanitario/TelaSanitario.tsx';
import { TelaTratos } from './tratos/TelaTratos.tsx';
import { TelaDaVoz } from './voz/TelaDaVoz.tsx';

export const rotasDoRotina: RouteObject[] = [
  { path: 'pasto', element: <TelaMenuDoPasto /> },
  { path: 'pasto/avaliacao', element: <TelaAvaliacaoDePasto /> },
  { path: 'pasto/chuva', element: <TelaChuva /> },
  { path: 'pasto/vedacao', element: <TelaVedacao /> },
  { path: 'sanitario', element: <TelaSanitario /> },
  { path: 'tratos', element: <TelaTratos /> },
  { path: 'acoes', element: <TelaAcoes /> },
  { path: 'voz', element: <TelaDaVoz /> },
  { path: 'como-fazer', element: <TelaComoFazer /> },
];
