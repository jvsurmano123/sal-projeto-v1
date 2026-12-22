import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { CAMINHO_INICIAL } from '../caminhos';
import { EsperaDoAcesso } from '../componentes/EsperaDoAcesso';
import { MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { useCampoGuardado } from '../dados/useCampoGuardado';

type Props = {
  readonly caminhoDoCampo: string | undefined;
  readonly entrada: string;
};

export function AcessoSemSessao({ caminhoDoCampo, entrada }: Props) {
  const guardado = useCampoGuardado();
  const { pathname } = useLocation();
  const [semSinal] = useState(() => !window.navigator.onLine);

  if (caminhoDoCampo === undefined || !semSinal || pathname !== CAMINHO_INICIAL || guardado === 'nenhum') {
    return <Navigate replace to={entrada} />;
  }
  if (guardado === 'guardado') return <Navigate replace to={caminhoDoCampo} />;
  return (
    <MolduraDeAcesso>
      <EsperaDoAcesso />
    </MolduraDeAcesso>
  );
}
