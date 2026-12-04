import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { BarraDoDocumento } from '@central/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { CabecalhoDaAba, Cartao, MolduraDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { ConteudoDaLeitura } from '../componentes/ConteudoDaLeitura.tsx';
import { GradeDaProjecaoEditavel } from '../componentes/GradeDaProjecao.tsx';
import { GraficoOriginalAtual } from '../componentes/GraficoOriginalAtual.tsx';
import { IndicesDaProjecao } from '../componentes/IndicesDaProjecao.tsx';
import { MovimentosPlanejados } from '../componentes/MovimentosPlanejados.tsx';
import { useGradeDaProjecao } from '../componentes/useGradeDaProjecao.ts';
import { useGravacaoDaProjecao } from '../dados/useGravacaoDaProjecao.ts';

export const prancheta = 'T-212' as const;

function SemPan() {
  return (
    <MolduraDaAba>
      <Cartao>
        <h2 className="font-display text-2xl leading-[30px] font-semibold text-foreground">
          Ainda não há projeção para projetar
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Publique o PAN da fazenda para a projeção nascer do rebanho planejado por categoria e mês.
        </p>
      </Cartao>
    </MolduraDaAba>
  );
}

function AvisoDaProjecao({ erro }: { readonly erro: string | null }) {
  if (erro === null) return null;
  return (
    <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
      {erro}
    </p>
  );
}

function ProjecaoEmEdicao(props: {
  readonly projecao: DadosDaProjecaoDaTelaDeRebanho;
  readonly fazendaId: string;
  readonly aoAtualizar: () => void;
}) {
  const { projecao, fazendaId } = props;
  const grade = useGradeDaProjecao(projecao);
  const [indices, setIndices] = useState<Readonly<Record<string, number>>>(() =>
    Object.fromEntries(projecao.indices.map((indice) => [indice.id, indice.valor])),
  );
  const { estado, erro, gravar } = useGravacaoDaProjecao(fazendaId, props.aoAtualizar);
  const conteudo = () => ({
    meses: projecao.meses,
    epocas: projecao.epocas,
    indices: projecao.indices.map((indice) => ({ ...indice, valor: indices[indice.id] ?? indice.valor })),
    categorias: projecao.categorias.map((categoria) => ({
      ...categoria,
      meses: projecao.meses.map((_mes, indiceDoMes) => grade.valor(categoria.nome, indiceDoMes)),
    })),
    alteradas: [],
    movimentos: projecao.movimentos,
    serie: projecao.serie,
    mesAtual: projecao.mesAtual,
    anoOriginal: projecao.anoOriginal,
  });
  const pedido = () => ({ ano: projecao.ano, revisao: projecao.revisao, conteudo: conteudo() });
  return (
    <MolduraDaAba>
      <BarraDoDocumento
        documento={projecao.documento}
        alteracoes={grade.alteracoes}
        versaoBase={projecao.versaoBase}
        detalheDaBase={projecao.detalheDaBase}
        editando={projecao.editando}
        acaoEmAndamento={estado}
        aoSalvar={() => {
          void gravar('salvando', pedido());
        }}
        aoPublicar={() => {
          void gravar('publicando', pedido());
        }}
      />
      <Link
        to={enderecoDaFazenda(fazendaId, 'lotes')}
        className="inline-flex min-h-11 items-center text-[13px] text-primary lg:min-h-0"
      >
        ‹ Rebanho
      </Link>
      <CabecalhoDaAba titulo={projecao.documento} descricao="Ordem: projeção → PAN → insumos (D-319)" />
      <AvisoDaProjecao erro={erro} />
      <IndicesDaProjecao indices={projecao.indices} valores={indices} aoMudar={setIndices} />
      <GradeDaProjecaoEditavel projecao={projecao} grade={grade} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <MovimentosPlanejados movimentos={projecao.movimentos} />
        <GraficoOriginalAtual projecao={projecao} />
      </div>
    </MolduraDaAba>
  );
}

export function TelaProjecao() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.projecao);
  return (
    <ConteudoDaLeitura leitura={leitura} oQue="a projeção de rebanho">
      {(projecao) =>
        projecao.categorias.length === 0 ? (
          <SemPan />
        ) : (
          <ProjecaoEmEdicao projecao={projecao} fazendaId={leitura.fazendaId} aoAtualizar={leitura.tentarDeNovo} />
        )
      }
    </ConteudoDaLeitura>
  );
}
