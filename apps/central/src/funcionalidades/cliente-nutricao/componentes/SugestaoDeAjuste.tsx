import type { CategoriaDoFechamentoDaTelaDeNutricao, SugestaoDeAjusteDaTelaDeNutricao } from '@central/aplicacao';
import { Botao, CampoDeTexto } from '@central/ui';
import { useState } from 'react';
import { Dialogo } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';

type Decisao = 'pendente' | 'aceita' | 'recusada';

function DialogoDeEdicao(props: {
  readonly sugestao: SugestaoDeAjusteDaTelaDeNutricao;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  return (
    <Dialogo
      forma="modal"
      titulo="Editar a sugestão de ajuste"
      sobretitulo={props.sugestao.suplemento}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => {
              props.aoConfirmar();
              props.aoFechar();
            }}
          >
            Aceitar com ajuste
          </Botao>
        </>
      }
    >
      <CampoDeTexto rotulo="Núcleo na fórmula (%)" defaultValue={String(props.sugestao.nucleoParaPct)} />
      <p className="text-sm leading-5 text-muted-foreground">
        Os outros ingredientes se ajustam para a fórmula continuar somando 1.000 kg/t.
      </p>
    </Dialogo>
  );
}

function Ingredientes({ sugestao }: { readonly sugestao: SugestaoDeAjusteDaTelaDeNutricao }) {
  return (
    <ul className="flex flex-col gap-1 text-sm leading-5">
      {sugestao.ingredientes.map((ingrediente) => (
        <li key={ingrediente.nome} className="flex justify-between gap-3">
          <span>{ingrediente.nome}</span>
          <span className="tabular-nums">
            {inteiro(ingrediente.deKgPorT)} → {inteiro(ingrediente.paraKgPorT)} kg/t
          </span>
        </li>
      ))}
    </ul>
  );
}

function Decidir(props: {
  readonly decisao: Decisao;
  readonly versaoNova: number;
  readonly aoEditar: () => void;
  readonly aoDecidir: (decisao: Decisao) => void;
}) {
  if (props.decisao !== 'pendente') {
    return (
      <p className="text-sm font-semibold text-foreground">
        {props.decisao === 'aceita' ? `Sugestão aceita · fórmula v${String(props.versaoNova)}` : 'Sugestão recusada'}
      </p>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-2 lg:flex lg:flex-wrap lg:justify-end">
      <Botao variante="secundario" className="order-2 lg:order-1" onClick={props.aoEditar}>
        Editar
      </Botao>
      <Botao
        variante="secundario"
        className="order-1 lg:order-2"
        onClick={() => {
          props.aoDecidir('recusada');
        }}
      >
        Recusar
      </Botao>
      <Botao
        className="order-3"
        onClick={() => {
          props.aoDecidir('aceita');
        }}
      >
        Aceitar
      </Botao>
    </div>
  );
}

export function SugestaoDeAjuste(props: {
  readonly sugestao: SugestaoDeAjusteDaTelaDeNutricao;
  readonly categoria: CategoriaDoFechamentoDaTelaDeNutricao;
  readonly aoDecidir: () => void;
}) {
  const { sugestao, categoria } = props;
  const [decisao, setDecisao] = useState<Decisao>('pendente');
  const [editando, setEditando] = useState<'sim' | 'nao'>('nao');
  const decidir = (nova: Decisao) => {
    setDecisao(nova);
    props.aoDecidir();
  };
  return (
    <section
      aria-label="Sugestão de ajuste de fórmula"
      className="flex flex-col gap-3 border border-border border-l-3 border-l-status-info bg-card p-4 lg:p-6"
    >
      <h3 className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Sugestão · {sugestao.suplemento} ({categoria.nome})
      </h3>
      <p className="text-sm leading-5 text-foreground">
        {categoria.nome}: consumo de {inteiro(categoria.realGramas)} g em vez de {inteiro(categoria.alvoGramas)} g. Para
        manter <strong>{inteiro(sugestao.nucleoGramasPorCabeca)} g de núcleo por cabeça/dia</strong>, o núcleo na
        fórmula passa de <strong>{sugestao.nucleoDePct}%</strong> para <strong>{sugestao.nucleoParaPct}%</strong>.
      </p>
      <Ingredientes sugestao={sugestao} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Aceita, vira a v{sugestao.versaoNova} da fórmula e vale na próxima batida; a fazenda é avisada (D-308).
      </p>
      <Decidir
        decisao={decisao}
        versaoNova={sugestao.versaoNova}
        aoEditar={() => {
          setEditando('sim');
        }}
        aoDecidir={decidir}
      />
      {editando === 'sim' ? (
        <DialogoDeEdicao
          sugestao={sugestao}
          aoFechar={() => {
            setEditando('nao');
          }}
          aoConfirmar={() => {
            decidir('aceita');
          }}
        />
      ) : null}
    </section>
  );
}
