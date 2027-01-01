import { Navigate, useLocation, useNavigate } from 'react-router';
import { CAMINHO_INICIAL } from '../caminhos';
import { EsperaDoAcesso } from '../componentes/EsperaDoAcesso';
import { FalhaAoConferirAcesso } from '../componentes/FalhaAoConferirAcesso';
import { MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import type { LeituraDoAcesso } from '../dados/useAcessoACentral';
import { useCampoGuardado, useConferenciaDemorada } from '../dados/useCampoGuardado';

type Props = {
  readonly leitura: Exclude<LeituraDoAcesso, { readonly tipo: 'pronta' }>;
  readonly caminhoDoCampo: string | undefined;
  readonly aoTentarDeNovo: () => void;
};

export function AcessoSemConferencia({ leitura, caminhoDoCampo, aoTentarDeNovo }: Props) {
  const guardado = useCampoGuardado();
  const demorou = useConferenciaDemorada();
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const falhou = leitura.tipo === 'falhou';
  const semInternet = falhou ? leitura.erro.codigo === 'sem_conexao' : demorou;
  const campo = guardado === 'guardado' ? caminhoDoCampo : undefined;

  if (campo !== undefined && semInternet && pathname === CAMINHO_INICIAL) return <Navigate replace to={campo} />;
  return (
    <MolduraDeAcesso>
      {falhou && guardado !== 'lendo' ? (
        <FalhaAoConferirAcesso
          erro={leitura.erro}
          aoTentarDeNovo={aoTentarDeNovo}
          aoAbrirCampo={
            campo === undefined
              ? undefined
              : () => {
                  void navegar(campo);
                }
          }
        />
      ) : (
        <EsperaDoAcesso />
      )}
    </MolduraDeAcesso>
  );
}
