import { roteiroAMostrar, type ComandoDaVisita, type Visita } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { lerDecimal } from '../../comum';
import { CampoDoKm } from './CampoDoKm.tsx';

export type EnviarNaVisita = (comando: ComandoDaVisita) => void;
export type PropsDaVisita = { readonly visita: Visita; readonly aoEnviar: EnviarNaVisita };

type PropsDaSaida = PropsDaVisita & {
  readonly perguntas?: { readonly feitas: number; readonly total: number } | undefined;
  readonly espera?: string | undefined;
};

function FormularioDoKm(props: {
  readonly titulo: string;
  readonly rotulo: string;
  readonly acao: string;
  readonly faltaKm: string;
  readonly espera?: string | undefined;
  readonly kmDaVisita: (km: number) => string | undefined;
  readonly resumo?: ReactNode;
  readonly aoConfirmar: (km: number) => void;
}) {
  const [texto, setTexto] = useState('');
  const km = lerDecimal(texto);
  const falta = props.espera ?? (km === null ? props.faltaKm : undefined);
  return (
    <section className="flex max-w-[560px] flex-col gap-4">
      <h2 className="font-display text-titulo-2 font-semibold">{props.titulo}</h2>
      {props.resumo}
      <CampoDoKm
        rotulo={props.rotulo}
        valor={texto}
        aoMudar={setTexto}
        detalhe={km === null ? undefined : props.kmDaVisita(km)}
      />
      <BotaoDeCampo
        {...(falta === undefined ? {} : { oQueFalta: falta })}
        onClick={() => {
          if (km !== null) props.aoConfirmar(km);
        }}
      >
        {props.acao}
      </BotaoDeCampo>
    </section>
  );
}

type PropsDaChegada = PropsDaVisita & {
  readonly roteiroVersaoId?: string;
  readonly espera?: string | undefined;
};

export function Chegada({ aoEnviar, roteiroVersaoId, espera }: PropsDaChegada) {
  return (
    <FormularioDoKm
      titulo="Chegada"
      rotulo="Km inicial do veículo"
      acao="Fazer check-in"
      faltaKm="Informe o km inicial"
      espera={espera}
      kmDaVisita={() => undefined}
      aoConfirmar={(kmInicial) => {
        aoEnviar({ tipo: 'fazer_checkin', kmInicial, ...(roteiroVersaoId === undefined ? {} : { roteiroVersaoId }) });
      }}
    />
  );
}

function LinhaDoResumo({ rotulo, valor }: { readonly rotulo: string; readonly valor: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between border-b border-border px-3 last:border-b-0">
      <dt className="text-base">{rotulo}</dt>
      <dd className="text-base font-bold tabular-nums">{valor}</dd>
    </div>
  );
}

function ResumoDaSaida({ visita, perguntas }: Pick<PropsDaSaida, 'visita' | 'perguntas'>) {
  const roteiro = roteiroAMostrar(visita.roteiro);
  const total = perguntas?.total ?? roteiro.length;
  const feitos = perguntas?.feitas ?? roteiro.filter(({ resposta }) => resposta !== null).length;
  const contar = (resposta: string) => roteiro.filter((item) => item.resposta === resposta).length;
  return (
    <dl className="flex flex-col border border-border bg-card">
      <LinhaDoResumo rotulo="Roteiro" valor={`${String(feitos)} de ${String(total)}`} />
      <LinhaDoResumo
        rotulo="Problemas · atenção"
        valor={`${String(contar('problema'))} · ${String(contar('atencao'))}`}
      />
    </dl>
  );
}

export function Saida({ visita, perguntas, espera, aoEnviar }: PropsDaSaida) {
  const { kmInicial } = visita;
  return (
    <FormularioDoKm
      titulo="Saída"
      rotulo="Km final do veículo"
      acao="Fazer check-out"
      faltaKm="Informe o km final"
      espera={espera}
      resumo={<ResumoDaSaida visita={visita} perguntas={perguntas} />}
      kmDaVisita={(km) =>
        kmInicial !== null && km >= kmInicial
          ? `${(km - kmInicial).toLocaleString('pt-BR')} km nesta visita`
          : undefined
      }
      aoConfirmar={(kmFinal) => {
        aoEnviar({ tipo: 'fazer_checkout', kmFinal });
      }}
    />
  );
}
