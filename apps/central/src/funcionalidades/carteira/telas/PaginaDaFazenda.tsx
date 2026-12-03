import type { FazendaAberta } from '@central/aplicacao';
import { Abas } from '@central/ui';
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { CAMINHO_DA_CARTEIRA, MolduraDaPagina, TelaSemPermissao } from '../../casca';
import {
  estaNaRevisao,
  PendenciasDaImportacao,
  ProvedorDaRevisaoDaImportacao,
  type FazendaDaRevisao,
} from '../../revisao-da-importacao';
import { ABAS_DO_CLIENTE, telaDeEntradaDoGrupo, telaDoEndereco, type AbaDoNucleo } from '../abasDoCliente.ts';
import { enderecoDaFazenda } from '../caminhos.ts';
import { NavegacaoDaAba } from '../componentes/NavegacaoDaAba.tsx';
import { FalhaDaLeitura } from '../componentes/FalhaDaLeitura.tsx';
import { SeletorDeFazenda } from '../componentes/SeletorDeFazenda.tsx';
import { useFazendaDaCarteira } from '../dados/useFazendaDaCarteira.ts';

export const prancheta = 'D-841' as const;

function EsperaDaFazenda() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 px-12 pt-8">
      <span className="sr-only">Abrindo a fazenda…</span>
      <span
        aria-hidden="true"
        className="h-4 w-48 animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none"
      />
      <span
        aria-hidden="true"
        className="h-[38px] w-96 animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none"
      />
      <span
        aria-hidden="true"
        className="h-10 w-72 animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none"
      />
    </div>
  );
}

function CabecalhoDaFazenda(props: {
  readonly aberta: FazendaAberta;
  readonly aba: AbaDoNucleo;
  readonly naRevisao: 'na_revisao' | 'nas_abas';
}) {
  const { aberta, aba } = props;
  const { fazenda, fazendasDoCliente } = aberta;
  return (
    <header className="flex flex-col gap-4 px-4 pt-6 lg:px-12 lg:pt-8">
      <nav aria-label="Trilha">
        <ol className="flex items-center gap-2 text-[13px] leading-4">
          <li>
            <Link to={CAMINHO_DA_CARTEIRA} className="font-medium text-primary hover:underline">
              Carteira
            </Link>
          </li>
          <li aria-hidden="true" className="text-muted-foreground">
            /
          </li>
          <li aria-current="page" className="text-muted-foreground">
            {fazenda.clienteNome}
          </li>
        </ol>
      </nav>
      <div className="flex flex-col gap-2.5">
        <h1 className="font-display text-titulo-1 font-semibold text-foreground">{fazenda.clienteNome}</h1>
        <SeletorDeFazenda
          atual={fazenda}
          fazendas={fazendasDoCliente}
          enderecoDe={(outra) => enderecoDaFazenda(outra.fazendaId, aba)}
        />
        {props.naRevisao === 'nas_abas' ? <PendenciasDaImportacao fazendaId={fazenda.fazendaId} /> : null}
      </div>
    </header>
  );
}

function FazendaAbertaComAbas({ aberta }: { readonly aberta: FazendaAberta }) {
  const local = useLocation();
  const navegar = useNavigate();
  const { grupo, tela } = telaDoEndereco(local.pathname);
  const naRevisao = estaNaRevisao(local.pathname) ? 'na_revisao' : 'nas_abas';
  const { fazendaId } = aberta.fazenda;
  const fazendaDaRevisao: FazendaDaRevisao = {
    nome: aberta.fazenda.nome,
    enderecoDasAbas: enderecoDaFazenda(fazendaId, 'pastos'),
  };
  return (
    <ProvedorDaRevisaoDaImportacao fazendaId={fazendaId}>
      <div className="mx-auto flex w-full max-w-conteudo flex-col gap-4">
        <CabecalhoDaFazenda aberta={aberta} aba={tela} naRevisao={naRevisao} />
        {naRevisao === 'na_revisao' ? (
          <Outlet context={fazendaDaRevisao} />
        ) : (
          <div className="[&_[role=tablist]]:px-4 lg:[&_[role=tablist]]:px-12">
            <Abas
              rotulo="Abas da fazenda"
              abas={ABAS_DO_CLIENTE}
              ativa={grupo.id}
              aoMudar={(destino) => {
                const proxima = telaDeEntradaDoGrupo(destino);
                if (proxima !== undefined) void navegar(enderecoDaFazenda(fazendaId, proxima));
              }}
            >
              <NavegacaoDaAba fazendaId={fazendaId} grupo={grupo} ativa={tela} />
              <Outlet />
            </Abas>
          </div>
        )}
      </div>
    </ProvedorDaRevisaoDaImportacao>
  );
}

export function PaginaDaFazenda() {
  const { fazendaId = '' } = useParams();
  const { leitura, tentarDeNovo } = useFazendaDaCarteira(fazendaId);
  switch (leitura.tipo) {
    case 'carregando':
      return <EsperaDaFazenda />;
    case 'pronta':
      return <FazendaAbertaComAbas aberta={leitura.aberta} />;
    case 'falhou':
      if (leitura.erro.codigo === 'fora_da_carteira') {
        return (
          <TelaSemPermissao titulo="Esta fazenda não está na sua carteira">
            Ela é atendida por outro consultor. Peça ao gestor para incluir você como consultor secundário.
          </TelaSemPermissao>
        );
      }
      return (
        <MolduraDaPagina>
          <FalhaDaLeitura erro={leitura.erro} oQue="A fazenda" aoTentarDeNovo={tentarDeNovo} />
        </MolduraDaPagina>
      );
  }
}
