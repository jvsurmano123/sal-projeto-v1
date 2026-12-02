import type { RevisaoDaImportacao } from '@central/aplicacao';
import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { AvisoDaTela, LinkComoBotao } from '../../casca';
import { useRevisaoDaImportacao } from '../dados/ProvedorDaRevisaoDaImportacao.tsx';
import { EsperaDaRevisao, FalhaDaRevisao } from '../componentes/EstadosDaRevisao.tsx';
import {
  AvisoDosLotesSemPasto,
  CabecalhoDaRevisao,
  CartaoDaTabela,
  CartaoDeProgresso,
  type FiltroDaTabela,
} from '../componentes/PartesDaRevisao.tsx';
import { TabelaDosLotes } from '../componentes/TabelaDosLotes.tsx';
import { TabelaDosPastos } from '../componentes/TabelaDosPastos.tsx';
import { plural } from '../textos.ts';

export const prancheta = 'T-285' as const;

export type FazendaDaRevisao = { readonly nome: string; readonly enderecoDasAbas: string };

type RevisaoEmAndamento = Exclude<RevisaoDaImportacao, { readonly situacao: 'sem_importacao' }>;

function filtrar<T extends { readonly situacao: { readonly tipo: string } }>(
  lista: ReadonlyArray<T>,
  filtro: FiltroDaTabela,
) {
  return filtro === 'todos' ? lista : lista.filter((item) => item.situacao.tipo === 'a_revisar');
}

function RevisaoAberta({
  revisao,
  nomeDaFazenda,
}: {
  readonly revisao: RevisaoEmAndamento;
  readonly nomeDaFazenda: string;
}) {
  const { escolherCategoria, escolherForrageira, concluirRevisao } = useRevisaoDaImportacao();
  const [filtroDosLotes, setFiltroDosLotes] = useState<FiltroDaTabela>('todos');
  const [filtroDosPastos, setFiltroDosPastos] = useState<FiltroDaTabela>('todos');
  const { lotes, pastos } = revisao;
  const lotesVisiveis = filtrar(lotes.lista, filtroDosLotes);
  const pastosVisiveis = filtrar(pastos.lista, filtroDosPastos);
  return (
    <>
      <CabecalhoDaRevisao nomeDaFazenda={nomeDaFazenda} revisao={revisao} aoConcluir={concluirRevisao} />
      <div className="flex gap-4">
        <CartaoDeProgresso
          titulo="Lotes com categoria"
          progresso={lotes}
          legenda={`${plural(lotes.lista.length, 'lote', 'lotes')} sem categoria no app atual`}
        />
        <CartaoDeProgresso
          titulo="Pastos com forrageira do catálogo"
          progresso={pastos}
          legenda={`${plural(pastos.lista.length, 'pasto', 'pastos')} com capim escrito à mão ou em branco`}
        />
      </div>
      <AvisoDosLotesSemPasto lotes={revisao.lotesSemPasto} />
      <CartaoDaTabela
        titulo={`Lotes sem categoria · ${String(lotes.lista.length)}`}
        explicacao="A categoria decide o tamanho máximo do lote e a demanda de capim"
        mostrando={lotesVisiveis.length}
        total={lotes.lista.length}
        filtro={filtroDosLotes}
        aoMudarFiltro={setFiltroDosLotes}
      >
        <TabelaDosLotes lotes={lotesVisiveis} aoEscolherCategoria={escolherCategoria} />
      </CartaoDaTabela>
      <CartaoDaTabela
        titulo={`Pastos sem forrageira do catálogo · ${String(pastos.lista.length)}`}
        explicacao="A forrageira traz a produção padrão Máxima do pasto"
        mostrando={pastosVisiveis.length}
        total={pastos.lista.length}
        filtro={filtroDosPastos}
        aoMudarFiltro={setFiltroDosPastos}
      >
        <TabelaDosPastos
          pastos={pastosVisiveis}
          forrageiras={revisao.forrageiras}
          aoEscolherForrageira={escolherForrageira}
        />
      </CartaoDaTabela>
    </>
  );
}

function ConteudoDaRevisao({ fazenda }: { readonly fazenda: FazendaDaRevisao }) {
  const { leitura, tentarDeNovo } = useRevisaoDaImportacao();
  switch (leitura.tipo) {
    case 'carregando':
      return <EsperaDaRevisao />;
    case 'falhou':
      return <FalhaDaRevisao codigo={leitura.erro.codigo} aoTentarDeNovo={tentarDeNovo} />;
    case 'sem_permissao':
      return (
        <AvisoDaTela nivel={2} titulo="Você não revisa a importação desta fazenda">
          Só o consultor da carteira escolhe a categoria dos lotes e a forrageira dos pastos. Peça ao gestor para
          incluir você na carteira desta fazenda.
        </AvisoDaTela>
      );
    case 'pronta':
      if (leitura.revisao.situacao === 'sem_importacao') {
        return (
          <AvisoDaTela
            nivel={2}
            titulo="Nada para revisar"
            acoes={<LinkComoBotao para={fazenda.enderecoDasAbas}>Voltar aos pastos</LinkComoBotao>}
          >
            Esta fazenda não veio do app atual, então não há lote sem categoria nem pasto sem forrageira para revisar.
          </AvisoDaTela>
        );
      }
      return <RevisaoAberta revisao={leitura.revisao} nomeDaFazenda={fazenda.nome} />;
  }
}

export function TelaRevisaoDaImportacao() {
  const fazenda = useOutletContext<FazendaDaRevisao>();
  return (
    <section aria-label="Revisão da importação" className="flex flex-col gap-6 px-12 pt-8 pb-12">
      <ConteudoDaRevisao fazenda={fazenda} />
    </section>
  );
}
