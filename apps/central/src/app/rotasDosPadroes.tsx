import type { RouteObject } from 'react-router';
import { CAMINHO_DOS_PADROES } from '../funcionalidades/casca';
import {
  TelaAlertas,
  TelaCategorias,
  TelaCausasERacas,
  TelaFatores,
  TelaInsumos,
  TelaMetas,
  TelaModelosSanitarios,
  TelaPops,
  TelaRecomendacoes,
  TelaRoteiroDeVisita,
  TelaSaude,
  TelaTrilha,
} from '../funcionalidades/padroes-maxima';
import { daArea } from './rotasPorPapel.tsx';

export function rotasDosPadroes(): RouteObject[] {
  return [
    ...daArea('padroes', {
      [`${CAMINHO_DOS_PADROES}/categorias`]: <TelaCategorias />,
      [`${CAMINHO_DOS_PADROES}/fatores`]: <TelaFatores />,
      [`${CAMINHO_DOS_PADROES}/insumos`]: <TelaInsumos />,
      [`${CAMINHO_DOS_PADROES}/modelos-sanitarios`]: <TelaModelosSanitarios />,
      [`${CAMINHO_DOS_PADROES}/metas`]: <TelaMetas />,
      [`${CAMINHO_DOS_PADROES}/alertas`]: <TelaAlertas />,
      [`${CAMINHO_DOS_PADROES}/saude`]: <TelaSaude />,
      [`${CAMINHO_DOS_PADROES}/roteiro-de-visita`]: <TelaRoteiroDeVisita />,
      [`${CAMINHO_DOS_PADROES}/recomendacoes`]: <TelaRecomendacoes />,
      [`${CAMINHO_DOS_PADROES}/pops`]: <TelaPops />,
      [`${CAMINHO_DOS_PADROES}/causas-e-racas`]: <TelaCausasERacas />,
      [`${CAMINHO_DOS_PADROES}/trilha`]: <TelaTrilha />,
    }),
  ];
}
