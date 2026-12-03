import type { DadosDosTratosDaTelaDePastagem, OperacaoDeTratoDaTelaDePastagem } from '@central/aplicacao';
import { BarraDoDocumento, Botao, SeloDeStatus } from '@central/ui';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Numero, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoSimulado } from '../componentes/AvisoSimulado.tsx';
import { DialogoDeOperacao, type NovaOperacao } from '../componentes/DialogoDeOperacao.tsx';
import { areaExecutada, numeroPtBr, situacaoDoTrato } from '../componentes/situacaoDoTrato.ts';
import { TabelaDeOperacoes } from '../componentes/TabelaDeOperacoes.tsx';

export const prancheta = 'T-233' as const;

function contar(operacoes: readonly OperacaoDeTratoDaTelaDePastagem[], situacao: ReturnType<typeof situacaoDoTrato>) {
  return operacoes.filter((operacao) => situacaoDoTrato(operacao) === situacao).length;
}

function Resumo({ operacoes }: { readonly operacoes: readonly OperacaoDeTratoDaTelaDePastagem[] }) {
  const planejada = operacoes.reduce((soma, operacao) => soma + operacao.areaPlanejadaHa, 0);
  const feita = operacoes.reduce((soma, operacao) => soma + areaExecutada(operacao), 0);
  const atrasadas = operacoes.filter((operacao) => situacaoDoTrato(operacao) === 'atrasada');
  const percentual = planejada === 0 ? 0 : Math.round((feita / planejada) * 100);
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <Numero
        rotulo="Operações"
        valor={String(operacoes.length)}
        detalhe={`${String(contar(operacoes, 'concluida'))} concluídas · ${String(contar(operacoes, 'em-andamento'))} em andamento · ${String(contar(operacoes, 'a-fazer') + atrasadas.length)} a fazer`}
      />
      <Numero
        rotulo="Área executada"
        valor={numeroPtBr(feita)}
        unidade={`de ${numeroPtBr(planejada)} ha planejados (${String(percentual)}%)`}
      />
      <Numero
        rotulo="Atrasada"
        valor={String(atrasadas.length)}
        tom={atrasadas.length > 0 ? 'warning' : 'neutro'}
        detalhe={atrasadas
          .map((operacao) => `${operacao.nome}, 0 de ${numeroPtBr(operacao.areaPlanejadaHa)} ha`)
          .join(' · ')}
      />
    </div>
  );
}

function BarraDoPlano(props: {
  readonly conteudo: DadosDosTratosDaTelaDePastagem;
  readonly editando: 'sim' | 'nao';
  readonly alteracoes: number;
  readonly aoEditar: () => void;
  readonly aoSimular: () => void;
}) {
  const { plano } = props.conteudo;
  if (props.editando === 'sim') {
    return (
      <BarraDoDocumento
        documento={plano.titulo}
        alteracoes={props.alteracoes}
        versaoBase={plano.versao}
        aoSalvar={props.aoSimular}
        aoPublicar={props.aoSimular}
      />
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3 border border-border bg-status-ok-soft px-4 py-3">
      <SeloDeStatus estado="ok" palavra={`Publicado v${String(plano.versao)}`} />
      <span className="font-semibold">{plano.titulo}</span>
      <span className="grow text-sm text-muted-foreground">{plano.vigencia}</span>
      <Botao variante="secundario" onClick={props.aoEditar}>
        Editar (cria rascunho v{plano.versao + 1})
      </Botao>
    </div>
  );
}

function operacaoNova(operacao: NovaOperacao, posicao: number): OperacaoDeTratoDaTelaDePastagem {
  return {
    id: `nova-${String(posicao)}`,
    nome: operacao.nome,
    produto: operacao.produto === '' ? '—' : operacao.produto,
    mes: operacao.mes,
    pastos: 0,
    areaPlanejadaHa: operacao.areaHa,
    quantidadePlanejada: 0,
    unidade: 'ha',
    atrasada: 'nao',
    execucoes: [],
  };
}

function Corpo(props: {
  readonly conteudo: DadosDosTratosDaTelaDePastagem;
  readonly nova: 'sim' | 'nao';
  readonly aoFecharNova: () => void;
}) {
  const [operacoes, setOperacoes] = useState(props.conteudo.operacoes);
  const [alteracoes, setAlteracoes] = useState(0);
  const [editando, setEditando] = useState<'sim' | 'nao'>('nao');
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  return (
    <>
      <BarraDoPlano
        conteudo={props.conteudo}
        editando={editando}
        alteracoes={alteracoes}
        aoEditar={() => {
          setEditando('sim');
        }}
        aoSimular={() => {
          setSimulado('sim');
        }}
      />
      <Resumo operacoes={operacoes} />
      <TabelaDeOperacoes operacoes={operacoes} />
      <p className="text-[13px] leading-5 text-muted-foreground">
        A fazenda informa a execução no campo (data, área feita e quantidade, pode ser parcial). O insumo baixa do
        estoque. Área acima do pasto pede conferência.
      </p>
      <AvisoSimulado ativo={simulado} />
      {props.nova === 'sim' ? (
        <DialogoDeOperacao
          aoFechar={props.aoFecharNova}
          aoConfirmar={(operacao) => {
            setOperacoes((atual) => [...atual, operacaoNova(operacao, atual.length)]);
            setAlteracoes((atual) => atual + 1);
            setEditando('sim');
            props.aoFecharNova();
          }}
        />
      ) : null}
    </>
  );
}

export function TelaTratos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.pastagem.tratos);
  const [nova, setNova] = useState<'sim' | 'nao'>('nao');
  return (
    <PaginaDaAba
      sobretitulo={`Pastagem · ${leitura.estado.tipo === 'pronta' ? leitura.estado.conteudo.safra : 'safra'}`}
      titulo="Tratos culturais"
      leitura={leitura}
      acoes={
        <Botao
          variante="secundario"
          onClick={() => {
            setNova('sim');
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          Nova operação
        </Botao>
      }
    >
      {(conteudo) => (
        <Corpo
          conteudo={conteudo}
          nova={nova}
          aoFecharNova={() => {
            setNova('nao');
          }}
        />
      )}
    </PaginaDaAba>
  );
}
