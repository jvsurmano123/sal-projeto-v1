import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, CAMINHOS_DA_MAXIMA, LinkComoBotao, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, diasDaSemanaDe, somarDias, textoDoDia, useFazendasDaCarteira } from '../../comum';
import { FormularioDaVisita } from '../componentes/FormularioDaVisita.tsx';
import { FrequenciaDoMes } from '../componentes/FrequenciaDoMes.tsx';
import { SemanaDaAgenda } from '../componentes/SemanaDaAgenda.tsx';
import { useVisitas } from '../dados/leituras.ts';

export const prancheta = 'T-102' as const;

const UMA_SEMANA = 7;

function BarraDaSemana({
  dias,
  aoMudar,
}: {
  readonly dias: ReadonlyArray<string>;
  readonly aoMudar: (n: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Botao
        variante="secundario"
        aria-label="Semana anterior"
        onClick={() => {
          aoMudar(-UMA_SEMANA);
        }}
      >
        ‹
      </Botao>
      <p className="text-sm font-medium tabular-nums">
        {textoDoDia(dias[0] ?? '').slice(0, 5)} a {textoDoDia(dias.at(-1) ?? '').slice(0, 5)}
      </p>
      <Botao
        variante="secundario"
        aria-label="Próxima semana"
        onClick={() => {
          aoMudar(UMA_SEMANA);
        }}
      >
        ›
      </Botao>
    </div>
  );
}

export function TelaAgenda() {
  const { gestao } = useCasosDeUso();
  const [base, setBase] = useState(() => gestao.hoje());
  const [formulario, setFormulario] = useState<'aberto' | 'fechado'>('fechado');
  const dias = diasDaSemanaDe(base);
  const leitura = useVisitas(dias[0] ?? base, dias.at(-1) ?? base);
  const { nomeDaFazenda } = useFazendasDaCarteira();
  const fechar = () => {
    setFormulario('fechado');
  };
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina titulo="Agenda">Você monta a agenda da semana livremente.</CabecalhoDaPagina>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BarraDaSemana
          dias={dias}
          aoMudar={(passo) => {
            setBase(somarDias(base, passo));
          }}
        />
        <div className="flex flex-wrap gap-3">
          <LinkComoBotao para={CAMINHOS_DA_MAXIMA.roteiro}>Roteiro no mapa</LinkComoBotao>
          <Botao
            onClick={() => {
              setFormulario('aberto');
            }}
          >
            + Nova visita
          </Botao>
        </div>
      </div>
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando a agenda">
        {(visitas) => (
          <SemanaDaAgenda dias={dias} visitas={visitas} hoje={gestao.hoje()} nomeDaFazenda={nomeDaFazenda} />
        )}
      </ConteudoDaLeitura>
      <FrequenciaDoMes hoje={gestao.hoje()} />
      {formulario === 'aberto' ? (
        <FormularioDaVisita
          dia={base}
          aoFechar={fechar}
          aoGravar={() => {
            fechar();
            leitura.atualizar();
          }}
        />
      ) : null}
    </MolduraDaPagina>
  );
}
