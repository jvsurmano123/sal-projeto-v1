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
import { ABAS_DO_NUCLEO, abaDoEndereco, enderecoDaFazenda, type AbaDoNucleo } from '../caminhos.ts';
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
    <header className="flex flex-col gap-4 px-12 pt-8">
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
  const aba = abaDoEndereco(local.pathname);
  const naRevisao = estaNaRevisao(local.pathname) ? 'na_revisao' : 'nas_abas';
  const { fazendaId } = aberta.fazenda;
  const fazendaDaRevisao: FazendaDaRevisao = {
    nome: aberta.fazenda.nome,
    enderecoDasAbas: enderecoDaFazenda(fazendaId),
  };
  return (
    <ProvedorDaRevisaoDaImportacao fazendaId={fazendaId}>
      <div className="mx-auto flex w-full max-w-conteudo flex-col gap-4">
        <CabecalhoDaFazenda aberta={aberta} aba={aba} naRevisao={naRevisao} />
        {naRevisao === 'na_revisao' ? (
          <Outlet context={fazendaDaRevisao} />
        ) : (
          <div className="[&_[role=tablist]]:px-12">
            <Abas
              rotulo="Abas da fazenda"
              abas={ABAS_DO_NUCLEO}
              ativa={aba}
              aoMudar={(destino) => {
                const proxima = ABAS_DO_NUCLEO.find((candidata) => candidata.id === destino);
                if (proxima !== undefined) void navegar(enderecoDaFazenda(fazendaId, proxima.id));
              }}
            >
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
