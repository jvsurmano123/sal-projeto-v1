import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';
import { rotasDoDistribuicao } from './modulos/distribuicao/rotas.tsx';
import { rotasDoEstoque } from './modulos/estoque/rotas.tsx';
import { rotasDoRebanho } from './modulos/rebanho/rotas.tsx';
import { rotasDoRotina } from './modulos/rotina/rotas.tsx';
import { rotasDaVisita } from './modulos/visita/rotas.tsx';
import { CascaDoCampo } from './telas/CascaDoCampo.tsx';
import { PortaoDoCampo } from './telas/PortaoDoCampo.tsx';

export const CAMINHO_DO_CAMPO = '/campo';

const BASE = '/src/funcionalidades/campo/telas';

export function rotasDoCampo(): RouteObject[] {
  return [
    {
      path: CAMINHO_DO_CAMPO,
      element: <PortaoDoCampo />,
      children: [
        { index: true, ...telaSobDemanda(`${BASE}/TelaEscolherFazenda.tsx`, 'TelaEscolherFazenda') },
        { path: 'semana', ...telaSobDemanda(`${BASE}/TelaFazendasDaSemana.tsx`, 'TelaFazendasDaSemana') },
        {
          path: ':fazendaId',
          element: <CascaDoCampo />,
          children: [
            { index: true, ...telaSobDemanda(`${BASE}/TelaGradeDoCampo.tsx`, 'TelaGradeDoCampo') },
            { path: 'pronto', ...telaSobDemanda(`${BASE}/TelaProntoParaOCampo.tsx`, 'TelaProntoParaOCampo') },
            { path: 'pendencias', ...telaSobDemanda(`${BASE}/TelaPendencias.tsx`, 'TelaPendencias') },
            {
              path: 'pendencias/:id/corrigir',
              ...telaSobDemanda(`${BASE}/TelaCorrigirLancamento.tsx`, 'TelaCorrigirLancamento'),
            },
            { path: 'menu', ...telaSobDemanda(`${BASE}/TelaMenuDoCampo.tsx`, 'TelaMenuDoCampo') },
            ...rotasDoDistribuicao(),
            ...rotasDoEstoque(),
            ...rotasDoRebanho(),
            ...rotasDoRotina(),
            ...rotasDaVisita(),
          ],
        },
      ],
    },
  ];
}
