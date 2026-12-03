import type { Visita } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, CAMINHOS_DA_MAXIMA, LinkComoBotao, MolduraDaPagina } from '../../casca';
import {
  ConteudoDaLeitura,
  diasDaSemanaDe,
  nomeDoDia,
  somarDias,
  textoDoDia,
  useFazendasDaCarteira,
} from '../../comum';
import { FormularioDaVisita } from '../componentes/FormularioDaVisita.tsx';
import { LinhaDaVisita } from '../componentes/LinhaDaVisita.tsx';
import { useVisitas } from '../dados/leituras.ts';

export const prancheta = 'T-102' as const;

const UMA_SEMANA = 7;

function DiaDaAgenda(props: {
  readonly dia: string;
  readonly visitas: ReadonlyArray<Visita>;
  readonly nomeDaFazenda: (id: string) => string;
}) {
  return (
    <section className="border border-border bg-card p-4">
      <h2 className="font-body pb-2 text-sm font-semibold text-foreground">
        {nomeDoDia(props.dia)} {textoDoDia(props.dia).slice(0, 5)}
      </h2>
      {props.visitas.length === 0 ? <p className="text-sm text-muted-foreground">Sem visita</p> : null}
      {props.visitas.map((visita) => (
        <LinhaDaVisita key={visita.id} visita={visita} fazenda={props.nomeDaFazenda(visita.fazendaId)} />
      ))}
    </section>
  );
}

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
        onClick={() => {
          aoMudar(-UMA_SEMANA);
        }}
      >
        Semana anterior
      </Botao>
      <p className="text-sm font-medium tabular-nums">
        {textoDoDia(dias[0] ?? '')} a {textoDoDia(dias.at(-1) ?? '')}
      </p>
      <Botao
        variante="secundario"
        onClick={() => {
          aoMudar(UMA_SEMANA);
        }}
      >
        Próxima semana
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
      <CabecalhoDaPagina titulo="Agenda">As visitas da sua carteira, por semana.</CabecalhoDaPagina>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BarraDaSemana
          dias={dias}
          aoMudar={(passo) => {
            setBase(somarDias(base, passo));
          }}
        />
        <div className="flex flex-wrap gap-3">
          <LinkComoBotao para={CAMINHOS_DA_MAXIMA.roteiro}>Roteiro da semana</LinkComoBotao>
          <Botao
            onClick={() => {
              setFormulario('aberto');
            }}
          >
            Nova visita
          </Botao>
        </div>
      </div>
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando a agenda">
        {(visitas) => (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {dias.map((dia) => (
              <DiaDaAgenda
                key={dia}
                dia={dia}
                visitas={visitas.filter((visita) => visita.dia === dia)}
                nomeDaFazenda={nomeDaFazenda}
              />
            ))}
          </div>
        )}
      </ConteudoDaLeitura>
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
