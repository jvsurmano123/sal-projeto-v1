import type { CategoriaDoFechamentoDaTelaDeNutricao, SugestaoDeAjusteDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { inteiro } from './formatar.ts';

type Decisao = 'pendente' | 'aceita' | 'recusada';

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
  readonly gravando: 'sim' | 'nao';
  readonly aoDecidir: (decisao: 'aceita' | 'recusada') => void;
}) {
  if (props.decisao !== 'pendente') {
    return (
      <p className="text-sm font-semibold text-foreground">
        {props.decisao === 'aceita' ? `Sugestão aceita · fórmula v${String(props.versaoNova)}` : 'Sugestão recusada'}
      </p>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:justify-end">
      <Botao
        variante="secundario"
        disabled={props.gravando === 'sim'}
        onClick={() => {
          props.aoDecidir('recusada');
        }}
      >
        Recusar
      </Botao>
      <Botao
        carregando={props.gravando === 'sim'}
        textoCarregando="Aplicando"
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
  readonly gravando: 'sim' | 'nao';
  readonly aoDecidir: (decisao: 'aceita' | 'recusada') => Promise<boolean>;
}) {
  const { sugestao, categoria } = props;
  const [decisao, setDecisao] = useState<Decisao>('pendente');
  const decidir = (nova: 'aceita' | 'recusada') => {
    void props.aoDecidir(nova).then((decidiu) => {
      if (decidiu) setDecisao(nova);
    });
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
      <Decidir decisao={decisao} versaoNova={sugestao.versaoNova} gravando={props.gravando} aoDecidir={decidir} />
    </section>
  );
}
