import type { FazendaDaPessoa } from '@central/aplicacao';
import { areaDaFazendaLiberada, type AreaDaFazenda } from '@central/dominio';
import { useState, type ReactNode } from 'react';
import { Navigate, Outlet, useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { BotaoSair, usePapeisDaSessao } from '../../acesso';
import { ConteudoDaLeitura, useLeitura } from '../../comum';
import { CAMINHO_DA_CARTEIRA, caminhoNaFazenda } from '../caminhos.ts';
import { BarraInferior } from '../componentes/BarraInferior.tsx';
import { ApoioDaTela } from '../componentes/ApoioDaTela.tsx';
import { BarraSuperior } from '../componentes/BarraSuperior.tsx';
import { FaixaDoAmbienteDeValidacao } from '../componentes/FaixaDoAmbienteDeValidacao.tsx';
import { GrupoDeLinks } from '../componentes/GrupoDeLinks.tsx';
import type { ModoDoMenu } from '../componentes/ItemDoMenu.tsx';
import { EscolhaDaFazenda, MenuDaFazenda } from '../componentes/MenuDaFazenda.tsx';
import { AvisoDaTela, CabecalhoDaPagina, LinkComoBotao, MolduraDaPagina } from '../componentes/Pagina.tsx';
import { ProvedorDaFazendaDaSessao, useFazendaDaSessao } from '../fazendaDaSessao.tsx';
import { atalhosDaFazenda, gruposDaFazenda } from '../menuDaFazenda.ts';
import { PularParaOConteudo } from './CascaDoPc.tsx';

export const prancheta = 'S-03' as const;

function primeiroTrecho(fazenda: FazendaDaPessoa) {
  if (areaDaFazendaLiberada(fazenda, 'pbc')) return 'inicio';
  if (areaDaFazendaLiberada(fazenda, 'campo')) return 'campo';
  return 'rebanho';
}

function CascaAberta(props: { readonly atual: FazendaDaPessoa; readonly fazendas: ReadonlyArray<FazendaDaPessoa> }) {
  const [modo, setModo] = useState<ModoDoMenu>('aberto');
  const { atual } = props;
  return (
    <ProvedorDaFazendaDaSessao fazenda={atual}>
      <div className="flex min-h-dvh bg-background font-body text-foreground">
        <PularParaOConteudo />
        <MenuDaFazenda
          {...props}
          modo={modo}
          aoAlternar={() => {
            setModo((anterior) => (anterior === 'aberto' ? 'recolhido' : 'aberto'));
          }}
        />
        <div className="flex min-w-0 grow flex-col">
          <FaixaDoAmbienteDeValidacao />
          <BarraSuperior
            busca={caminhoNaFazenda(atual.fazendaId, 'busca')}
            rotuloDaBusca={`Buscar em ${atual.nome}: lote, pasto, entrega…`}
            notificacoes={caminhoNaFazenda(atual.fazendaId, 'notificacoes')}
            apoio={<ApoioDaTela densidade="escritorio" />}
          />
          <div className="px-4 pt-4 md:hidden">
            <EscolhaDaFazenda {...props} />
          </div>
          <main id="conteudo" tabIndex={-1} className="min-w-0 grow pb-16 focus-visible:outline-none md:pb-0">
            <Outlet />
          </main>
        </div>
        <BarraInferior itens={atalhosDaFazenda(atual)} />
      </div>
    </ProvedorDaFazendaDaSessao>
  );
}

function SemFazenda() {
  return (
    <MolduraDaPagina>
      <AvisoDaTela nivel={1} titulo="Você ainda não está em nenhuma fazenda" acoes={<BotaoSair />}>
        Peça um convite ao dono da fazenda ou à consultora da Máxima.
      </AvisoDaTela>
    </MolduraDaPagina>
  );
}

function EscolherCasca({ fazendas }: { readonly fazendas: ReadonlyArray<FazendaDaPessoa> }) {
  const { fazendaId } = useParams();
  const [primeira] = fazendas;
  if (primeira === undefined) return <SemFazenda />;
  const atual = fazendas.find((fazenda) => fazenda.fazendaId === fazendaId);
  if (fazendaId === undefined) {
    return <Navigate replace to={caminhoNaFazenda(primeira.fazendaId, primeiroTrecho(primeira))} />;
  }
  if (atual === undefined) {
    return (
      <MolduraDaPagina>
        <AvisoDaTela
          nivel={1}
          titulo="Você não tem acesso a esta fazenda"
          acoes={
            <LinkComoBotao para={caminhoNaFazenda(primeira.fazendaId, primeiroTrecho(primeira))}>
              Ir para {primeira.nome}
            </LinkComoBotao>
          }
        >
          Se deveria ter, peça um convite ao dono.
        </AvisoDaTela>
      </MolduraDaPagina>
    );
  }
  return <CascaAberta atual={atual} fazendas={fazendas} />;
}

export function CascaDaFazenda() {
  const { lerFazendasDaPessoa } = useCasosDeUso();
  const papeis = usePapeisDaSessao();
  const leitura = useLeitura(lerFazendasDaPessoa);
  if (papeis.length > 0) return <Navigate replace to={CAMINHO_DA_CARTEIRA} />;
  return (
    <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a fazenda…">
      {(fazendas) => <EscolherCasca fazendas={fazendas} />}
    </ConteudoDaLeitura>
  );
}

export function PortaoDaFazenda({ area, children }: { readonly area: AreaDaFazenda; readonly children?: ReactNode }) {
  const fazenda = useFazendaDaSessao();
  if (areaDaFazendaLiberada(fazenda, area)) return children ?? <Outlet />;
  const titulo =
    area === 'pbc'
      ? 'O PBC e as entregas não estão liberados'
      : area === 'painel'
        ? 'O painel é do dono e do gerente'
        : area === 'aprovacoes'
          ? 'As aprovações não estão liberadas para você'
          : 'Esta área é do dono';
  return (
    <MolduraDaPagina>
      <AvisoDaTela
        nivel={1}
        titulo={titulo}
        acoes={
          <LinkComoBotao para={caminhoNaFazenda(fazenda.fazendaId, primeiroTrecho(fazenda))}>
            Voltar ao início
          </LinkComoBotao>
        }
      >
        O seu papel na fazenda não abre esta tela. Se precisar, peça ao dono para liberar.
      </AvisoDaTela>
    </MolduraDaPagina>
  );
}

export function TelaMaisDaFazenda() {
  const fazenda = useFazendaDaSessao();
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina titulo="Mais" />
      {gruposDaFazenda(fazenda).map(({ titulo, itens }) => (
        <GrupoDeLinks key={titulo} titulo={titulo} itens={itens} />
      ))}
      <BotaoSair />
    </MolduraDaPagina>
  );
}
