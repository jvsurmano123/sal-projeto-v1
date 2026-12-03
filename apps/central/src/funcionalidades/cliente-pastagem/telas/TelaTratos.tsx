import type { DadosDosTratosDaTelaDePastagem, OperacaoDeTratoDaTelaDePastagem } from '@central/aplicacao';
import { BarraDoDocumento, Botao, SeloDeStatus, type AcaoEmAndamento } from '@central/ui';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Numero, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoDaGravacao } from '../componentes/AvisoDaGravacao.tsx';
import { AvisoSimulado } from '../componentes/AvisoSimulado.tsx';
import { contarAlteracoes, montarOperacaoDaTela } from '../componentes/calculosDosTratos.ts';
import { DialogoDeOperacao, type OperacaoInformada } from '../componentes/DialogoDeOperacao.tsx';
import { areaExecutada, numeroPtBr, situacaoDoTrato } from '../componentes/situacaoDoTrato.ts';
import { TabelaDeOperacoes } from '../componentes/TabelaDeOperacoes.tsx';
import {
  useGravacaoDosTratos,
  type AvisoDaGravacao as Aviso,
  type GravacaoDosTratos,
} from '../componentes/useGravacaoDosTratos.ts';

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
  readonly alteracoes: number;
  readonly acao: AcaoEmAndamento;
  readonly gravacao: GravacaoDosTratos | undefined;
  readonly editando: 'sim' | 'nao';
  readonly aoEditar: () => void;
  readonly aoSimular: () => void;
  readonly aoSalvar: () => void;
  readonly aoPublicar: () => void;
}) {
  const { plano } = props.conteudo;
  if (props.gravacao !== undefined) {
    return (
      <BarraDoDocumento
        documento={plano.titulo}
        alteracoes={props.alteracoes}
        versaoBase={plano.versao > 0 ? plano.versao : null}
        detalheDaBase={plano.vigencia}
        acaoEmAndamento={props.acao}
        aoSalvar={props.aoSalvar}
        aoPublicar={props.aoPublicar}
      />
    );
  }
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

function Corpo(props: {
  readonly conteudo: DadosDosTratosDaTelaDePastagem;
  readonly gravacao: GravacaoDosTratos | undefined;
  readonly nova: 'sim' | 'nao';
  readonly aoFecharNova: () => void;
}) {
  const [operacoes, setOperacoes] = useState(props.conteudo.operacoes);
  const [editando, setEditando] = useState<OperacaoDeTratoDaTelaDePastagem>();
  const [editandoPlano, setEditandoPlano] = useState<'sim' | 'nao'>('nao');
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  const [proximoId, setProximoId] = useState(0);
  const gravar = useGravacaoDosTratos({ conteudo: props.conteudo, operacoes }, props.gravacao, () => {
    setSimulado('sim');
  });
  const alteracoes = contarAlteracoes(props.conteudo.operacoes, operacoes);
  const aplicar = (informada: OperacaoInformada) => {
    const id = editando?.id ?? `nova-${String(proximoId)}`;
    const operacao = montarOperacaoDaTela({ id, informada, conteudo: props.conteudo, anterior: editando });
    setOperacoes((atuais) =>
      editando === undefined ? [...atuais, operacao] : atuais.map((atual) => (atual.id === editando.id ? operacao : atual)),
    );
    setProximoId((atual) => atual + 1);
    setEditando(undefined);
    setEditandoPlano('sim');
    props.aoFecharNova();
  };
  return (
    <>
      <BarraDoPlano
        conteudo={props.conteudo}
        alteracoes={alteracoes}
        acao={gravar.acao}
        gravacao={props.gravacao}
        editando={editandoPlano}
        aoEditar={() => {
          setEditandoPlano('sim');
        }}
        aoSimular={() => {
          setSimulado('sim');
        }}
        aoSalvar={gravar.salvar}
        aoPublicar={gravar.publicar}
      />
      <Resumo operacoes={operacoes} />
      <TabelaDeOperacoes operacoes={operacoes} aoEditar={setEditando} />
      {operacoes.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma operação no plano. Comece com “Nova operação”; o campo informa a execução depois de publicar.
        </p>
      ) : null}
      <p className="text-[13px] leading-5 text-muted-foreground">
        A fazenda informa a execução no campo (data, área feita e quantidade, pode ser parcial). O insumo baixa do
        estoque. Área acima do pasto pede conferência.
      </p>
      <AvisoSimulado ativo={simulado} />
      {props.nova === 'sim' || editando !== undefined ? (
        <DialogoDeOperacao
          insumos={props.conteudo.insumos}
          pastos={props.conteudo.pastos}
          mesAtual={props.conteudo.mesAtual}
          inicial={editando}
          aoFechar={() => {
            setEditando(undefined);
            props.aoFecharNova();
          }}
          aoConfirmar={aplicar}
        />
      ) : null}
    </>
  );
}

export function TelaTratos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.pastagem.tratos);
  const [nova, setNova] = useState<'sim' | 'nao'>('nao');
  const [aviso, setAviso] = useState<Aviso>();
  const gravador = paginaDoCliente.pastagem.gravacaoDosTratos;
  const real = leitura.estado.tipo === 'pronta' && leitura.estado.origem === 'real';
  const gravacao =
    real && gravador !== undefined
      ? { gravador, fazendaId: leitura.fazendaId, recarregar: leitura.tentarDeNovo, aoAvisar: setAviso }
      : undefined;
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
        <>
          <AvisoDaGravacao aviso={aviso} />
          <Corpo
            conteudo={conteudo}
            gravacao={gravacao}
            nova={nova}
            aoFecharNova={() => {
              setNova('nao');
            }}
          />
        </>
      )}
    </PaginaDaAba>
  );
}
