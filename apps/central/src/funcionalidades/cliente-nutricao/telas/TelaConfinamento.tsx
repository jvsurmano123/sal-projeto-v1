import type { DadosDoConfinamentoDaTelaDeNutricao, GiroDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useGravacaoDoGiro } from '../dados/useGravacaoDoGiro.ts';
import { Cartao, PaginaDaAba, Seletor, useDadosDaTela } from '../../cliente/index.ts';
import { EditorDoGiro } from '../componentes/EditorDoGiro.tsx';
import { IndicadoresDoConfinamento } from '../componentes/IndicadoresDoConfinamento.tsx';
import { GraficoDeGmd, TabelaDosGiros } from '../componentes/TabelaDosGiros.tsx';

export const prancheta = 'T-224' as const;

const TODOS = 'todos';

function Filtros(props: {
  readonly conteudo: DadosDoConfinamentoDaTelaDeNutricao;
  readonly retiro: string;
  readonly ano: string;
  readonly aoMudarRetiro: (valor: string) => void;
  readonly aoMudarAno: (valor: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-end justify-end gap-2">
      <Seletor
        rotulo="Retiro"
        valor={props.retiro}
        aoMudar={props.aoMudarRetiro}
        opcoes={[
          { valor: TODOS, rotulo: 'Todos os retiros' },
          ...props.conteudo.retiros.map((nome) => ({ valor: nome, rotulo: nome })),
        ]}
      />
      <Seletor
        rotulo="Ano"
        valor={props.ano}
        aoMudar={props.aoMudarAno}
        opcoes={[{ valor: TODOS, rotulo: 'Todos' }, ...props.conteudo.anos.map((ano) => ({ valor: ano, rotulo: ano }))]}
      />
    </div>
  );
}

function ResultadoDoConfinamento(props: {
  readonly conteudo: DadosDoConfinamentoDaTelaDeNutricao;
  readonly giros: ReadonlyArray<GiroDoConfinamentoDaTelaDeNutricao>;
  readonly aoEditar: (giro: GiroDoConfinamentoDaTelaDeNutricao) => void;
}) {
  return (
    <>
      <IndicadoresDoConfinamento
        giros={props.giros}
        podeVerReais={props.conteudo.podeVerReais}
        precoDaArroba={props.conteudo.precoDaArrobaDeVenda}
      />
      <TabelaDosGiros giros={props.giros} podeVerReais={props.conteudo.podeVerReais} aoEditar={props.aoEditar} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Valores em R$ só para quem vê R$ (D-054). Giro sem pesagem de saída mostra &quot;≈&quot; e &quot;na saída&quot;,
        nunca número inventado.
      </p>
      <Cartao titulo="GMD por giro · kg/dia">
        <GraficoDeGmd giros={props.giros} />
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          tracejado = giro em andamento (≈ estimado até a saída)
        </p>
      </Cartao>
    </>
  );
}

function Confinamento(props: {
  readonly conteudo: DadosDoConfinamentoDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly aoAtualizar: () => void;
}) {
  const { conteudo, fazendaId } = props;
  const [retiro, setRetiro] = useState(TODOS);
  const [ano, setAno] = useState(conteudo.anos[0] ?? TODOS);
  const [editando, setEditando] = useState<GiroDoConfinamentoDaTelaDeNutricao | undefined>(undefined);
  const [criando, setCriando] = useState<'sim' | 'nao'>('nao');
  const giros = conteudo.giros.filter(
    (giro) => (retiro === TODOS || giro.retiro === retiro) && (ano === TODOS || giro.ano === ano),
  );
  const { salvando, erro, salvar, limparErro } = useGravacaoDoGiro(fazendaId, props.aoAtualizar);
  const editorAberto = criando === 'sim' || editando !== undefined;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <Filtros conteudo={conteudo} retiro={retiro} ano={ano} aoMudarRetiro={setRetiro} aoMudarAno={setAno} />
        <Botao
          onClick={() => {
            setEditando(undefined);
            setCriando('sim');
          }}
        >
          + Novo giro
        </Botao>
      </div>
      {editorAberto ? (
        <EditorDoGiro
          key={editando?.id ?? 'novo'}
          giro={editando}
          lotes={conteudo.lotes}
          retiros={conteudo.retirosDaFazenda}
          salvando={salvando}
          erro={erro}
          aoSalvar={(giro) => {
            void salvar(giro).then((gravado) => {
              if (!gravado) return;
              setEditando(undefined);
              setCriando('nao');
            });
          }}
          aoCancelar={() => {
            setEditando(undefined);
            setCriando('nao');
            limparErro();
          }}
        />
      ) : null}
      <ResultadoDoConfinamento conteudo={conteudo} giros={giros} aoEditar={setEditando} />
    </>
  );
}

export function TelaConfinamento() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.nutricao.confinamento);
  return (
    <PaginaDaAba
      titulo="Confinamento"
      descricao="Calculado dos lotes nos currais, das pesagens de entrada e saída, do romaneio e das baixas de insumo (D-123). Não é mais digitado por retiro."
      leitura={leitura}
    >
      {(conteudo) => (
        <Confinamento conteudo={conteudo} fazendaId={leitura.fazendaId} aoAtualizar={leitura.tentarDeNovo} />
      )}
    </PaginaDaAba>
  );
}
