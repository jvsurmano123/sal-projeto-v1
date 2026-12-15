import { useCallback, useMemo, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeRegra } from '../../comum/componentes/AvisoDeRegra.tsx';
import { AcoesDasDistribuicoes } from '../componentes/AcoesDasDistribuicoes.tsx';
import {
  exportarDoHistorico,
  useExportacaoVisivel,
  type ExportacaoVisivel,
} from '../componentes/ExportacaoDoHistorico.ts';
import {
  CabecalhoDoHistorico,
  ExclusaoDoHistorico,
  TabelaDoHistorico,
} from '../componentes/PecasDoHistoricoDaFazenda.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { OrigemDaLeitura } from '../portas.ts';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';

export const prancheta = 'T-411' as const;

export const TITULO_DO_AVISO_DE_EXCLUSAO = 'Excluir distribuição';
export const TEXTO_DO_AVISO_DE_EXCLUSAO =
  'Nada é apagado por aqui. Para tirar uma distribuição lançada errado, peça a correção ao admin da fazenda ou ao consultor: o lançamento fica guardado e a correção é registrada com quem a fez.';

function useFiltrosDoHistorico(iniciais: ReadonlyArray<DistribuicaoLancada>) {
  const [lista, setLista] = useState(iniciais);
  const [retiro, setRetiro] = useState('todos');
  const [busca, setBusca] = useState('');
  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  const visiveis = useMemo(
    () =>
      lista.filter(
        (lancamento) =>
          (retiro === 'todos' || lancamento.retiro === retiro) &&
          lancamento.pasto.toLocaleLowerCase('pt-BR').includes(termo),
      ),
    [lista, retiro, termo],
  );
  return { lista, setLista, retiro, setRetiro, busca, setBusca, termo, visiveis };
}

function CorpoDasDistribuicoes(props: {
  readonly historico: HistoricoDeDistribuicoes;
  readonly aviso: string | null;
  readonly avisar: (mensagem: string) => void;
  readonly origem: OrigemDaLeitura;
  readonly aoMudarExportacao: (exportacao: ExportacaoVisivel) => void;
}) {
  const { historico, avisar } = props;
  const { ehDono } = usePermissoes();
  const { setLista, retiro, setRetiro, busca, setBusca, termo, visiveis } = useFiltrosDoHistorico(
    historico.lancamentos,
  );
  const [marcados, setMarcados] = useState<ReadonlyArray<string>>([]);
  const [exclusao, setExclusao] = useState<ReadonlyArray<string>>([]);
  useExportacaoVisivel({ historico, visiveis, origem: props.origem }, props.aoMudarExportacao);
  return (
    <>
      <CabecalhoDoHistorico
        historico={historico}
        aviso={props.aviso}
        origem={props.origem}
        retiro={retiro}
        busca={busca}
        aoMudarRetiro={setRetiro}
        aoMudarBusca={setBusca}
      />
      {ehDono && props.origem !== 'exemplo' ? (
        <AvisoDeRegra titulo={TITULO_DO_AVISO_DE_EXCLUSAO} texto={TEXTO_DO_AVISO_DE_EXCLUSAO} />
      ) : null}
      <TabelaDoHistorico
        historico={historico}
        visiveis={visiveis}
        filtrado={retiro !== 'todos' || termo !== '' ? 'sim' : 'nao'}
        marcados={marcados}
        aoMudarMarcados={setMarcados}
        aoExcluir={setExclusao}
        podeExcluir={ehDono && props.origem === 'exemplo' ? 'sim' : 'nao'}
        aoVerMais={() => {
          avisar('Os outros lançamentos não foram carregados.');
        }}
      />
      <ExclusaoDoHistorico
        exclusao={exclusao}
        aoFechar={() => {
          setExclusao([]);
        }}
        aoConfirmar={() => {
          setLista((atual) => atual.filter((lancamento) => !exclusao.includes(lancamento.id)));
          setMarcados([]);
          setExclusao([]);
          avisar('Os lançamentos continuam no servidor.');
        }}
      />
    </>
  );
}

export function TelaDistribuicoes() {
  const { exemplos } = useCasosDeUso();
  const { fazenda } = usePermissoes();
  const [aviso, setAviso] = useState<string | null>(null);
  const [leitura, setLeitura] = useState(0);
  const [exportacao, setExportacao] = useState<ExportacaoVisivel | null>(null);
  const aoMudarExportacao = useCallback((visivel: ExportacaoVisivel) => {
    setExportacao(visivel);
  }, []);
  const exportar = useCallback(
    (saida: string) => exportarDoHistorico({ exportacao, saida, fazendaId: fazenda.fazendaId, avisar: setAviso }),
    [exportacao, fazenda.fazendaId],
  );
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
            void exportar(saida);
          }}
        />
      }
    >
      {(historico, origem) => (
        <CorpoDasDistribuicoes
          historico={historico}
          aviso={aviso}
          avisar={setAviso}
          origem={origem}
          aoMudarExportacao={aoMudarExportacao}
        />
      )}
    </TelaDaFazenda>
  );
}
