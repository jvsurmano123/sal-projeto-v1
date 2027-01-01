import { lazy, Suspense } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { enderecoDeEntrar } from '../caminhos';
import { AcessoPeloAppAtual } from '../componentes/AcessoPeloAppAtual';
import { EsperaDoAcesso } from '../componentes/EsperaDoAcesso';
import { MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { useAcessoACentral } from '../dados/useAcessoACentral';
import { useSairDaCentral } from '../dados/useSairDaCentral';
import { ProvedorDosPapeis } from '../papeisDaSessao.tsx';
import { AcessoSemConferencia } from './AcessoSemConferencia';
import { AcessoSemSessao } from './AcessoSemSessao';
import { PortaoDoTermo } from './TelaTermoDeUso';

export const prancheta = 'T-009' as const;

const TelaSegundaConfirmacao = lazy(() =>
  import('./TelaSegundaConfirmacao').then((modulo) => ({ default: modulo.TelaSegundaConfirmacao })),
);

function Conteudo({ fazendaNaCentral }: { readonly fazendaNaCentral: 'ligada' | 'desligada' }) {
  if (fazendaNaCentral === 'desligada') return <Outlet />;
  return (
    <PortaoDoTermo>
      <Outlet />
    </PortaoDoTermo>
  );
}

export function PortaoDeAcesso({
  enderecoDoAppAtual,
  fazendaNaCentral = 'desligada',
  caminhoDoCampo,
}: {
  readonly enderecoDoAppAtual: string;
  readonly fazendaNaCentral?: 'ligada' | 'desligada';
  readonly caminhoDoCampo?: string | undefined;
}) {
  const { leitura, tentarDeNovo } = useAcessoACentral();
  const { situacao: saida, sair } = useSairDaCentral();
  const local = useLocation();
  const navegar = useNavigate();
  const aqui = `${local.pathname}${local.search}`;

  if (leitura.tipo === 'pronta') {
    switch (leitura.situacao.tipo) {
      case 'liberado':
        return (
          <ProvedorDosPapeis papeis={leitura.situacao.papeis}>
            <Conteudo fazendaNaCentral={fazendaNaCentral} />
          </ProvedorDosPapeis>
        );
      case 'sem_sessao':
        return <AcessoSemSessao caminhoDoCampo={caminhoDoCampo} entrada={enderecoDeEntrar(aqui)} />;
      case 'sessao_expirada':
        return <AcessoSemSessao caminhoDoCampo={caminhoDoCampo} entrada={enderecoDeEntrar(aqui, 'sessao_expirada')} />;
      case 'segundo_fator':
        return (
          <MolduraDeAcesso>
            <Suspense fallback={<EsperaDoAcesso />}>
              <TelaSegundaConfirmacao
                etapa={leitura.situacao.etapa}
                aoConfirmar={tentarDeNovo}
                aoPedirNovoLogin={() => {
                  void navegar(enderecoDeEntrar(aqui, 'codigos_errados'), { replace: true });
                }}
              />
            </Suspense>
          </MolduraDeAcesso>
        );
      case 'pelo_app_atual':
        return fazendaNaCentral === 'ligada' ? (
          <ProvedorDosPapeis papeis={[]}>
            <Conteudo fazendaNaCentral="ligada" />
          </ProvedorDosPapeis>
        ) : (
          <MolduraDeAcesso>
            <AcessoPeloAppAtual enderecoDoAppAtual={enderecoDoAppAtual} saida={saida} aoSair={sair} />
          </MolduraDeAcesso>
        );
    }
  }
  return <AcessoSemConferencia leitura={leitura} caminhoDoCampo={caminhoDoCampo} aoTentarDeNovo={tentarDeNovo} />;
}
