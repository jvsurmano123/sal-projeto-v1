import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Gaveta } from '../../comum';
import { AcoesDasDistribuicoes } from '../componentes/AcoesDasDistribuicoes.tsx';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { BarraDeFiltros, ListaDasDistribuicoes } from '../componentes/PecasDoHistorico.tsx';
import { ResumoDoHistorico } from '../componentes/ResumoDoHistorico.tsx';
import type { TotaisDaTabela } from '../componentes/TabelaDeDistribuicoes.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { OrigemDaLeitura } from '../portas.ts';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';

export const prancheta = 'T-411' as const;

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

function CorpoDasDistribuicoes(props: {
  readonly historico: HistoricoDeDistribuicoes;
  readonly aviso: string | null;
  readonly avisar: (mensagem: string) => void;
  readonly origem: OrigemDaLeitura;
}) {
  const { historico } = props;
  const { ehDono, fazenda } = usePermissoes();
  const [lista, setLista] = useState(historico.lancamentos);
  const [retiro, setRetiro] = useState('todos');
  const [busca, setBusca] = useState('');
  const [marcados, setMarcados] = useState<ReadonlyArray<string>>([]);
  const [exclusao, setExclusao] = useState<ReadonlyArray<string>>([]);
  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  const visiveis = lista.filter(
    (lancamento) =>
      (retiro === 'todos' || lancamento.retiro === retiro) &&
      lancamento.pasto.toLocaleLowerCase('pt-BR').includes(termo),
  );
  return (
    <>
      <BarraDeFiltros
        periodo={historico.periodo}
        retiro={retiro}
        retiros={historico.retiros}
        busca={busca}
        atualizacao={`Atualizado às ${historico.atualizadoAs} · ${String(historico.totalDeLancamentos)} lançamentos`}
        aoMudarRetiro={setRetiro}
        aoMudarBusca={setBusca}
      />
      <AvisoDeExemplo mensagem={props.aviso} origem={props.origem} />
      <ResumoDoHistorico historico={historico} fazendaId={fazenda.fazendaId} />
      <ListaDasDistribuicoes
        lancamentos={visiveis}
        selecionados={marcados}
        podeExcluir={ehDono && props.origem === 'exemplo' ? 'sim' : 'nao'}
        totais={totaisDe(historico, visiveis, retiro !== 'todos' || termo !== '' ? 'sim' : 'nao')}
        aoMudarMarcados={setMarcados}
        aoExcluir={setExclusao}
        aoVerMais={() => {
          props.avisar('Os outros lançamentos não foram carregados.');
        }}
      />
      {exclusao.length > 0 ? (
        <ConfirmarExclusao
          quantidade={exclusao.length}
          aoFechar={() => {
            setExclusao([]);
          }}
          aoConfirmar={() => {
            setLista((atual) => atual.filter((lancamento) => !exclusao.includes(lancamento.id)));
            setMarcados([]);
            setExclusao([]);
            props.avisar('Os lançamentos continuam no servidor.');
          }}
        />
      ) : null}
    </>
  );
}

export function TelaDistribuicoes() {
  const { exemplos } = useCasosDeUso();
  const [aviso, setAviso] = useState<string | null>(null);
  const [leitura, setLeitura] = useState(0);
  return (
    <TelaDaFazenda
      key={leitura}
      ler={exemplos.fazenda.lerDistribuicoes}
      area="Acompanhamento"
      titulo="Histórico de distribuições"
      descricao="Cada abastecimento de cocho lançado no campo, com qualidade, sobra e local."
      acaoDoCabecalho={
        <AcoesDasDistribuicoes
          aoAtualizar={() => {
            setAviso(null);
            setLeitura((anterior) => anterior + 1);
          }}
          aoExportar={(saida) => {
            setAviso(`${saida}: a exportação ainda não está disponível.`);
          }}
        />
      }
    >
      {(historico, origem) => (
        <CorpoDasDistribuicoes historico={historico} aviso={aviso} avisar={setAviso} origem={origem} />
      )}
    </TelaDaFazenda>
  );
}
