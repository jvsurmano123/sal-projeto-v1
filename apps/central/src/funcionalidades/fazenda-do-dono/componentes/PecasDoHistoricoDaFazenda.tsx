import { Botao } from '@central/ui';
import { usePermissoes } from './TelaDaFazenda.tsx';
import { ResumoDoHistorico } from './ResumoDoHistorico.tsx';
import { AvisoDeExemplo } from './AvisoDeExemplo.tsx';
import type { OrigemDaLeitura } from '../portas.ts';
import type { Dispatch, SetStateAction } from 'react';
import { Gaveta } from '../../comum';
import type { TotaisDaTabela } from './TabelaDeDistribuicoes.tsx';
import { BarraDeFiltros, ListaDasDistribuicoes } from './PecasDoHistorico.tsx';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';

function ConfirmarExclusao(props: {
  readonly quantidade: number;
  readonly aoConfirmar: () => void;
  readonly aoFechar: () => void;
}) {
  return (
    <Gaveta
      forma="modal"
      titulo={`Excluir ${String(props.quantidade)} lançamento(s)?`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="perigo" onClick={props.aoConfirmar}>
            Confirmar exclusão
          </Botao>
        </>
      }
    >
      <p className="text-sm">
        Os lançamentos saem do histórico e dos totais de sacos. Nesta tela de exemplo, nada é apagado de verdade.
      </p>
    </Gaveta>
  );
}

function totaisDe(
  historico: HistoricoDeDistribuicoes,
  visiveis: ReadonlyArray<DistribuicaoLancada>,
  filtrado: 'sim' | 'nao',
): TotaisDaTabela {
  if (filtrado === 'nao') {
    return {
      lancamentos: historico.totalDeLancamentos,
      pastos: historico.pastosAtendidos,
      sacos: historico.totalDeSacos,
      cochoRuim: historico.lancamentosComCochoRuim,
      restantes: historico.totalDeLancamentos - visiveis.length,
    };
  }
  return {
    lancamentos: visiveis.length,
    pastos: new Set(visiveis.map((lancamento) => lancamento.pasto)).size,
    sacos: visiveis.reduce((soma, lancamento) => soma + lancamento.sacos, 0),
    cochoRuim: visiveis.filter((lancamento) => lancamento.cocho === 'ruim').length,
    restantes: 0,
  };
}

export function CabecalhoDoHistorico(props: {
  readonly historico: HistoricoDeDistribuicoes;
  readonly aviso: string | null;
  readonly origem: OrigemDaLeitura;
  readonly retiro: string;
  readonly busca: string;
  readonly aoMudarRetiro: (retiro: string) => void;
  readonly aoMudarBusca: (busca: string) => void;
}) {
  const { fazenda } = usePermissoes();
  return (
    <>
      <BarraDeFiltros
        periodo={props.historico.periodo}
        retiro={props.retiro}
        retiros={props.historico.retiros}
        busca={props.busca}
        atualizacao={`Atualizado às ${props.historico.atualizadoAs} · ${String(props.historico.totalDeLancamentos)} lançamentos`}
        aoMudarRetiro={props.aoMudarRetiro}
        aoMudarBusca={props.aoMudarBusca}
      />
      <AvisoDeExemplo mensagem={props.aviso} origem={props.origem} />
      <ResumoDoHistorico historico={props.historico} fazendaId={fazenda.fazendaId} />
    </>
  );
}

export function FiltrosDoHistorico(props: {
  readonly historico: HistoricoDeDistribuicoes;
  readonly retiro: string;
  readonly busca: string;
  readonly aoMudarRetiro: (retiro: string) => void;
  readonly aoMudarBusca: (busca: string) => void;
}) {
  return (
    <BarraDeFiltros
      periodo={props.historico.periodo}
      retiro={props.retiro}
      retiros={props.historico.retiros}
      busca={props.busca}
      atualizacao={`Atualizado às ${props.historico.atualizadoAs} · ${String(props.historico.totalDeLancamentos)} lançamentos`}
      aoMudarRetiro={props.aoMudarRetiro}
      aoMudarBusca={props.aoMudarBusca}
    />
  );
}

export function TabelaDoHistorico(props: {
  readonly historico: HistoricoDeDistribuicoes;
  readonly visiveis: ReadonlyArray<DistribuicaoLancada>;
  readonly filtrado: 'sim' | 'nao';
  readonly marcados: ReadonlyArray<string>;
  readonly aoMudarMarcados: Dispatch<SetStateAction<ReadonlyArray<string>>>;
  readonly aoExcluir: (exclusao: ReadonlyArray<string>) => void;
  readonly podeExcluir: 'sim' | 'nao';
  readonly aoVerMais: () => void;
}) {
  return (
    <ListaDasDistribuicoes
      lancamentos={props.visiveis}
      selecionados={props.marcados}
      podeExcluir={props.podeExcluir}
      totais={totaisDe(props.historico, props.visiveis, props.filtrado)}
      aoMudarMarcados={props.aoMudarMarcados}
      aoExcluir={props.aoExcluir}
      aoVerMais={props.aoVerMais}
    />
  );
}

export function ExclusaoDoHistorico(props: {
  readonly exclusao: ReadonlyArray<string>;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  if (props.exclusao.length === 0) return null;
  return (
    <ConfirmarExclusao quantidade={props.exclusao.length} aoFechar={props.aoFechar} aoConfirmar={props.aoConfirmar} />
  );
}
