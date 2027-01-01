import { roteiroAMostrar, type ComandoDaVisita, type Visita } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { lerDecimal } from '../../comum';
import { CampoDoKm } from './CampoDoKm.tsx';

export type EnviarNaVisita = (comando: ComandoDaVisita) => void;
export type PropsDaVisita = { readonly visita: Visita; readonly aoEnviar: EnviarNaVisita };

const AVISO_DO_GPS = 'GPS e foto do painel ainda não são gravados.';

function FormularioDoKm(props: {
  readonly titulo: string;
  readonly rotulo: string;
  readonly acao: string;
  readonly faltaKm: string;
  readonly kmDaVisita: (km: number) => string | undefined;
  readonly resumo?: ReactNode;
  readonly aoConfirmar: (km: number) => void;
}) {
  const [texto, setTexto] = useState('');
  const km = lerDecimal(texto);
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
      <p className="text-sm text-muted-foreground">{AVISO_DO_GPS}</p>
      <BotaoDeCampo
        {...(km === null ? { oQueFalta: props.faltaKm } : {})}
        onClick={() => {
          if (km !== null) props.aoConfirmar(km);
        }}
      >
        {props.acao}
      </BotaoDeCampo>
    </section>
  );
}

export function Chegada({ aoEnviar }: PropsDaVisita) {
  return (
    <FormularioDoKm
      titulo="Chegada"
      rotulo="Km inicial do veículo"
      acao="Fazer check-in"
      faltaKm="Informe o km inicial"
      kmDaVisita={() => undefined}
      aoConfirmar={(kmInicial) => {
        aoEnviar({ tipo: 'fazer_checkin', kmInicial });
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

function ResumoDaSaida({ visita }: { readonly visita: Visita }) {
  const roteiro = roteiroAMostrar(visita.roteiro);
  const total = roteiro.length;
  const feitos = roteiro.filter(({ resposta }) => resposta !== null).length;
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

export function Saida({ visita, aoEnviar }: PropsDaVisita) {
  const { kmInicial } = visita;
  return (
    <FormularioDoKm
      titulo="Saída"
      rotulo="Km final do veículo"
      acao="Fazer check-out"
      faltaKm="Informe o km final"
      resumo={<ResumoDaSaida visita={visita} />}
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
