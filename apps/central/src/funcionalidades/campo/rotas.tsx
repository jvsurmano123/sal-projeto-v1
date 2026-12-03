import type { RouteObject } from 'react-router';
import { rotasDoDistribuicao } from './modulos/distribuicao/rotas.tsx';
import { rotasDoEstoque } from './modulos/estoque/rotas.tsx';
import { rotasDoRebanho } from './modulos/rebanho/rotas.tsx';
import { rotasDoRotina } from './modulos/rotina/rotas.tsx';
import { CascaDoCampo } from './telas/CascaDoCampo.tsx';
import { PortaoDoCampo } from './telas/PortaoDoCampo.tsx';
import { TelaCorrigirLancamento } from './telas/TelaCorrigirLancamento.tsx';
import { TelaEscolherFazenda } from './telas/TelaEscolherFazenda.tsx';
import { TelaGradeDoCampo } from './telas/TelaGradeDoCampo.tsx';
import { TelaMenuDoCampo } from './telas/TelaMenuDoCampo.tsx';
import { TelaPendencias } from './telas/TelaPendencias.tsx';
import { TelaProntoParaOCampo } from './telas/TelaProntoParaOCampo.tsx';

export const CAMINHO_DO_CAMPO = '/campo';

export function rotasDoCampo(): RouteObject[] {
  return [
    {
      path: CAMINHO_DO_CAMPO,
      element: <PortaoDoCampo />,
      children: [
        { index: true, element: <TelaEscolherFazenda /> },
        {
          path: ':fazendaId',
          element: <CascaDoCampo />,
          children: [
            { index: true, element: <TelaGradeDoCampo /> },
            { path: 'pronto', element: <TelaProntoParaOCampo /> },
            { path: 'pendencias', element: <TelaPendencias /> },
            { path: 'pendencias/:id/corrigir', element: <TelaCorrigirLancamento /> },
            { path: 'menu', element: <TelaMenuDoCampo /> },
            ...rotasDoDistribuicao,
            ...rotasDoEstoque,
            ...rotasDoRebanho,
            ...rotasDoRotina,
          ],
        },
      ],
    },
  ];
}
