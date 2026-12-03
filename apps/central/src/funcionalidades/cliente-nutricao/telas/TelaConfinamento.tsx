import type { DadosDoConfinamentoDaTelaDeNutricao, GiroDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, FaixaDeNumeros, Numero, PaginaDaAba, Seletor, useDadosDaTela } from '../../cliente/index.ts';
import { GraficoDeGmd, TabelaDosGiros } from '../componentes/TabelaDosGiros.tsx';
import { decimal, inteiro, reais } from '../componentes/formatar.ts';
import { mediaPorCabeca } from '../componentes/mediaDosGiros.ts';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-224' as const;

const TODOS = 'todos';

type Giro = GiroDoConfinamentoDaTelaDeNutricao;

function valorOuSemBase(valor: number | null, formatar: (numero: number) => string) {
  return valor === null ? 'sem base' : formatar(valor);
}

function Indicadores(props: { readonly giros: readonly Giro[]; readonly podeVerReais: 'sim' | 'nao' }) {
  const finalizados = props.giros.filter((giro) => giro.situacao === 'finalizado');
  const media = (campo: (giro: Giro) => number | null) => mediaPorCabeca(finalizados, campo);
  return (
    <FaixaDeNumeros>
      <Numero
        rotulo="GMD médio"
        valor={valorOuSemBase(
          media((giro) => giro.gmdKg),
          (v) => decimal(v, 2),
        )}
        unidade="kg/dia"
        detalhe={`${String(finalizados.length)} giros finalizados`}
      />
      <Numero
        rotulo="Rendimento de carcaça"
        valor={valorOuSemBase(
          media((giro) => giro.rendimentoPct),
          (v) => decimal(v, 1),
        )}
        unidade="%"
      />
      <Numero
        rotulo="Conversão"
        valor={valorOuSemBase(
          media((giro) => giro.conversao),
          (v) => decimal(v, 1),
        )}
        unidade="kg MS/kg"
      />
      {props.podeVerReais === 'sim' ? (
        <Numero
          rotulo="Custo da @ produzida"
          valor={valorOuSemBase(
            media((giro) => giro.custoArroba),
            (v) => reais(v, 0),
          )}
        />
      ) : null}
    </FaixaDeNumeros>
  );
}

function Confinamento(props: { readonly conteudo: DadosDoConfinamentoDaTelaDeNutricao }) {
  const { conteudo } = props;
  const [retiro, setRetiro] = useState(TODOS);
  const [ano, setAno] = useState(conteudo.anos[0] ?? TODOS);
  const giros = conteudo.giros.filter(
    (giro) => (retiro === TODOS || giro.retiro === retiro) && (ano === TODOS || giro.ano === ano),
  );
  const cabecas = giros.reduce((soma, giro) => soma + giro.cabecas, 0);
  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <Seletor
          rotulo="Retiro"
          valor={retiro}
          aoMudar={setRetiro}
          opcoes={[
            { valor: TODOS, rotulo: 'Todos' },
            ...conteudo.retiros.map((nome) => ({ valor: nome, rotulo: nome })),
          ]}
        />
        <Seletor
          rotulo="Ano"
          valor={ano}
          aoMudar={setAno}
          opcoes={[{ valor: TODOS, rotulo: 'Todos' }, ...conteudo.anos.map((item) => ({ valor: item, rotulo: item }))]}
        />
        <p className="text-sm leading-5 text-muted-foreground">
          {giros.length} giros · {inteiro(cabecas)} cab
        </p>
      </div>
      <Indicadores giros={giros} podeVerReais={conteudo.podeVerReais} />
      <Cartao titulo="GMD por giro · kg/dia">
        <GraficoDeGmd giros={giros} />
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          tracejado = giro em andamento (≈ estimado até a saída)
        </p>
      </Cartao>
      <TabelaDosGiros giros={giros} podeVerReais={conteudo.podeVerReais} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Indicadores calculados dos eventos de entrada, pesagem e saída (D-123); não há lançamento manual.
      </p>
    </>
  );
}

export function TelaConfinamento() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.nutricao.confinamento);
  const { aviso, simular } = useSimulacao();
  return (
    <PaginaDaAba
      sobretitulo="T-224"
      titulo="Confinamento"
      leitura={leitura}
      acoes={
        <Botao variante="secundario" onClick={simular}>
          Exportar Excel
        </Botao>
      }
    >
      {(conteudo) => (
        <>
          {aviso}
          <Confinamento conteudo={conteudo} />
        </>
      )}
    </PaginaDaAba>
  );
}
