import { Navigate, Outlet, useLocation } from 'react-router';
import { enderecoDeEntrar } from '../caminhos';
import { AcessoPeloAppAtual } from '../componentes/AcessoPeloAppAtual';
import { EsperaDoAcesso } from '../componentes/EsperaDoAcesso';
import { FalhaAoConferirAcesso } from '../componentes/FalhaAoConferirAcesso';
import { MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { useAcessoACentral } from '../dados/useAcessoACentral';
import { useSairDaCentral } from '../dados/useSairDaCentral';

export const prancheta = 'T-009' as const;

export function PortaoDeAcesso({ enderecoDoAppAtual }: { readonly enderecoDoAppAtual: string }) {
  const { leitura, tentarDeNovo } = useAcessoACentral();
  const { situacao: saida, sair } = useSairDaCentral();
  const local = useLocation();
  const aqui = `${local.pathname}${local.search}`;

  if (leitura.tipo === 'pronta') {
    switch (leitura.situacao.tipo) {
      case 'liberado':
        return <Outlet />;
      case 'sem_sessao':
        return <Navigate replace to={enderecoDeEntrar(aqui)} />;
      case 'sessao_expirada':
        return <Navigate replace to={enderecoDeEntrar(aqui, 'sessao_expirada')} />;
      case 'pelo_app_atual':
        return (
          <MolduraDeAcesso>
            <AcessoPeloAppAtual enderecoDoAppAtual={enderecoDoAppAtual} saida={saida} aoSair={sair} />
          </MolduraDeAcesso>
        );
    }
  }
  return (
    <MolduraDeAcesso>
      {leitura.tipo === 'falhou' ? (
        <FalhaAoConferirAcesso erro={leitura.erro} aoTentarDeNovo={tentarDeNovo} />
      ) : (
        <EsperaDoAcesso />
      )}
    </MolduraDeAcesso>
  );
}
