import type { RouteObject } from 'react-router';
import { CAMINHOS_DA_MAXIMA as C } from '../funcionalidades/casca';
import { daArea } from './rotasPorPapel.tsx';
import { telaSobDemanda } from './telasSobDemanda.ts';

const SUPORTE = '/src/funcionalidades/suporte/index.ts';

export function rotasDoSuporte(): RouteObject[] {
  return [daArea('suporte', [{ path: `${C.suporte}/:chamadoId?`, ...telaSobDemanda(SUPORTE, 'TelaSuporte') }])];
}
