import type { RouteObject } from 'react-router';
import { CAMINHO_DOS_PADROES } from '../funcionalidades/casca';
import { daArea } from './rotasPorPapel.tsx';
import { telaSobDemanda } from './telasSobDemanda.ts';

const PADROES = '/src/funcionalidades/padroes-maxima/index.ts';

function rotasDosPadroesMaxima(): RouteObject[] {
  return [
    { path: `${CAMINHO_DOS_PADROES}/categorias`, ...telaSobDemanda(PADROES, 'TelaCategorias') },
    { path: `${CAMINHO_DOS_PADROES}/fatores`, ...telaSobDemanda(PADROES, 'TelaFatores') },
    { path: `${CAMINHO_DOS_PADROES}/insumos`, ...telaSobDemanda(PADROES, 'TelaInsumos') },
    { path: `${CAMINHO_DOS_PADROES}/modelos-sanitarios`, ...telaSobDemanda(PADROES, 'TelaModelosSanitarios') },
    { path: `${CAMINHO_DOS_PADROES}/metas`, ...telaSobDemanda(PADROES, 'TelaMetas') },
    { path: `${CAMINHO_DOS_PADROES}/alertas`, ...telaSobDemanda(PADROES, 'TelaAlertas') },
    { path: `${CAMINHO_DOS_PADROES}/saude`, ...telaSobDemanda(PADROES, 'TelaSaude') },
    { path: `${CAMINHO_DOS_PADROES}/roteiro-de-visita`, ...telaSobDemanda(PADROES, 'TelaRoteiroDeVisita') },
    { path: `${CAMINHO_DOS_PADROES}/recomendacoes`, ...telaSobDemanda(PADROES, 'TelaRecomendacoes') },
    { path: `${CAMINHO_DOS_PADROES}/pops`, ...telaSobDemanda(PADROES, 'TelaPops') },
    { path: `${CAMINHO_DOS_PADROES}/causas-e-racas`, ...telaSobDemanda(PADROES, 'TelaCausasERacas') },
    { path: `${CAMINHO_DOS_PADROES}/trilha`, ...telaSobDemanda(PADROES, 'TelaTrilha') },
  ];
}

export function rotasDosPadroes(): RouteObject[] {
  return [daArea('padroes', rotasDosPadroesMaxima())];
}
