import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Gaveta, GradeDeNumeros, Numero, textoDoNumero } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import {
  AvisoDePastosSemDistribuicao,
  BarraDeFiltros,
  BarraDeSelecao,
  ListaDasDistribuicoes,
} from '../componentes/PecasDoHistorico.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../tipos.ts';

export const prancheta = 'T-411' as const;

function Resumo({
  historico,
  lancamentos,
}: {
  readonly historico: HistoricoDeDistribuicoes;
  readonly lancamentos: ReadonlyArray<DistribuicaoLancada>;
}) {
  const sacos = lancamentos.reduce((soma, lancamento) => soma + lancamento.sacos, 0);
  const toneladas = (sacos * historico.pesoDoSacoKg) / 1000;
  return (
    <GradeDeNumeros>
      <Numero
        rotulo="Pastos atendidos"
        valor={`${String(historico.pastosAtendidos)} de ${String(historico.pastosTotal)}`}
        detalhe="com distribuição no período"
      />
      <Numero rotulo="Lançamentos" valor={textoDoNumero(lancamentos.length)} detalhe="registros de auditoria" />
      <Numero
        rotulo="Sacos distribuídos"
        valor={textoDoNumero(sacos)}
        detalhe={`${String(toneladas).replace('.', ',')} t · saco de ${String(historico.pesoDoSacoKg)} kg`}
      />
    </GradeDeNumeros>
  );
}

function Indicadores(props: {
  readonly aviso: string | null;
  readonly historico: HistoricoDeDistribuicoes;
  readonly lancamentos: ReadonlyArray<DistribuicaoLancada>;
}) {
  return (
    <>
      <AvisoDeExemplo mensagem={props.aviso} />
      <Resumo historico={props.historico} lancamentos={props.lancamentos} />
      <AvisoDePastosSemDistribuicao pastos={props.historico.pastosSemDistribuicao} />
    </>
  );
}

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

function CorpoDasDistribuicoes({ historico }: { readonly historico: HistoricoDeDistribuicoes }) {
  const { ehDono } = usePermissoes();
  const [lista, setLista] = useState(historico.lancamentos);
  const [retiro, setRetiro] = useState('todos');
  const [marcados, setMarcados] = useState<ReadonlyArray<string>>([]);
  const [exclusao, setExclusao] = useState<ReadonlyArray<string>>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const visiveis = lista.filter((lancamento) => retiro === 'todos' || lancamento.retiro === retiro);
  return (
    <>
      <BarraDeFiltros
        periodo={historico.periodo}
        retiro={retiro}
        retiros={historico.retiros}
        registros={visiveis.length}
        aoMudarRetiro={setRetiro}
        aoAtualizar={() => {
          setAviso('Nada mudou: os dados de exemplo são fixos.');
        }}
        aoExportar={(saida) => {
          setAviso(`${saida} não foi gerado.`);
        }}
      />
      <Indicadores aviso={aviso} historico={historico} lancamentos={visiveis} />
      <BarraDeSelecao
        quantidade={marcados.length}
        podeExcluir={ehDono ? 'sim' : 'nao'}
        aoLimpar={() => {
          setMarcados([]);
        }}
        aoExcluir={() => {
          setExclusao(marcados);
        }}
      />
      <ListaDasDistribuicoes
        lancamentos={visiveis}
        selecionados={marcados}
        podeExcluir={ehDono ? 'sim' : 'nao'}
        aoMudarMarcados={setMarcados}
        aoExcluir={(id) => {
          setExclusao([id]);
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
            setAviso('Os lançamentos continuam no servidor.');
          }}
        />
      ) : null}
    </>
  );
}

export function TelaDistribuicoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerDistribuicoes}
      area="Acompanhamento"
      titulo="Histórico de distribuições"
      descricao="Cada abastecimento de cocho lançado no campo, com qualidade, sobra e local."
    >
      {(historico) => <CorpoDasDistribuicoes historico={historico} />}
    </TelaDaFazenda>
  );
}
