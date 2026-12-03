import type { DadosDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, Seletor, useDadosDaTela } from '../../cliente/index.ts';
import { IndicadoresDoConfinamento } from '../componentes/IndicadoresDoConfinamento.tsx';
import { GraficoDeGmd, TabelaDosGiros } from '../componentes/TabelaDosGiros.tsx';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-224' as const;

const TODOS = 'todos';

function Filtros(props: {
  readonly conteudo: DadosDoConfinamentoDaTelaDeNutricao;
  readonly retiro: string;
  readonly ano: string;
  readonly aoMudarRetiro: (valor: string) => void;
  readonly aoMudarAno: (valor: string) => void;
  readonly aoExportar: () => void;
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
      <Botao variante="secundario" onClick={props.aoExportar}>
        Exportar Excel
      </Botao>
    </div>
  );
}

function Confinamento(props: { readonly conteudo: DadosDoConfinamentoDaTelaDeNutricao }) {
  const { conteudo } = props;
  const [retiro, setRetiro] = useState(TODOS);
  const [ano, setAno] = useState(conteudo.anos[0] ?? TODOS);
  const { aviso, simular } = useSimulacao();
  const giros = conteudo.giros.filter(
    (giro) => (retiro === TODOS || giro.retiro === retiro) && (ano === TODOS || giro.ano === ano),
  );
  return (
    <>
      <Filtros
        conteudo={conteudo}
        retiro={retiro}
        ano={ano}
        aoMudarRetiro={setRetiro}
        aoMudarAno={setAno}
        aoExportar={simular}
      />
      {aviso}
      <IndicadoresDoConfinamento
        giros={giros}
        podeVerReais={conteudo.podeVerReais}
        precoDaArroba={conteudo.precoDaArrobaDeVenda}
      />
      <TabelaDosGiros giros={giros} podeVerReais={conteudo.podeVerReais} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Valores em R$ só para quem vê R$ (D-054). Giro sem pesagem de saída mostra &quot;≈&quot; e &quot;na saída&quot;,
        nunca número inventado.
      </p>
      <Cartao titulo="GMD por giro · kg/dia">
        <GraficoDeGmd giros={giros} />
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          tracejado = giro em andamento (≈ estimado até a saída)
        </p>
      </Cartao>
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
      {(conteudo) => <Confinamento conteudo={conteudo} />}
    </PaginaDaAba>
  );
}
