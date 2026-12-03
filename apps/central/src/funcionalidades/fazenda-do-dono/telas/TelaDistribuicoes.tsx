import { Botao } from '@central/ui';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Escolha, Gaveta, GradeDeNumeros, Numero, Vazio, textoDoNumero } from '../../comum';
import { AcoesDasDistribuicoes } from '../componentes/AcoesDasDistribuicoes.tsx';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TabelaDeDistribuicoes } from '../componentes/TabelaDeDistribuicoes.tsx';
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
  const opcoes = [
    { valor: 'todos', rotulo: 'Todos os retiros' },
    ...historico.retiros.map((nome) => ({ valor: nome, rotulo: nome })),
  ];
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <p className="text-sm">
            Período <span className="font-medium tabular-nums">{historico.periodo}</span>
          </p>
          <Escolha rotulo="Retiro" valor={retiro} opcoes={opcoes} aoMudar={setRetiro} />
        </div>
        <AcoesDasDistribuicoes
          registros={visiveis.length}
          aoAtualizar={() => {
            setAviso('Nada mudou: os dados de exemplo são fixos.');
          }}
          aoExportar={(saida) => {
            setAviso(`${saida} não foi gerado.`);
          }}
        />
      </div>
      <AvisoDeExemplo mensagem={aviso} />
      <Resumo historico={historico} lancamentos={visiveis} />
      <p className="flex items-center gap-2 border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm">
        <TriangleAlert aria-hidden="true" className="size-4" />
        {historico.pastosSemDistribuicao.length} pastos sem distribuição: {historico.pastosSemDistribuicao.join(', ')}
      </p>
      {ehDono && marcados.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 bg-foreground px-3 py-2 text-sm text-background">
          <span className="grow font-semibold">{marcados.length} selecionados</span>
          <Botao
            variante="texto"
            onClick={() => {
              setMarcados([]);
            }}
          >
            Limpar
          </Botao>
          <Botao
            variante="perigo"
            onClick={() => {
              setExclusao(marcados);
            }}
          >
            Excluir selecionados
          </Botao>
        </div>
      ) : null}
      {visiveis.length === 0 ? (
        <Vazio titulo="Nenhuma distribuição neste período">Mude o período ou o retiro.</Vazio>
      ) : (
        <TabelaDeDistribuicoes
          lancamentos={visiveis}
          selecionados={marcados}
          podeExcluir={ehDono ? 'sim' : 'nao'}
          aoMarcar={(id) => {
            setMarcados((atual) => (atual.includes(id) ? atual.filter((outro) => outro !== id) : [...atual, id]));
          }}
          aoExcluir={(id) => {
            setExclusao([id]);
          }}
        />
      )}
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
