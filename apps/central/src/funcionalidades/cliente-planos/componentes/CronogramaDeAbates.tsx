import type { DadosDoPlanoTaticoDaTelaDePlanos, MesDoCronogramaDaTelaDePlanos } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { Seletor } from '../../cliente/index.ts';
import {
  numero,
  ocupacaoDoMes,
  percentualComSinal,
  situacaoDoMes,
  somar,
  totaisDoCronograma,
  TODOS_OS_SISTEMAS,
} from './calculosDoPlano.ts';

function Ocupacao({ percentual }: { readonly percentual: number }) {
  const acima = percentual > 100;
  return (
    <span className="flex items-center gap-2">
      <span role="img" aria-label={`${String(percentual)}% da capacidade`} className="h-1.5 w-28 bg-secondary">
        <span
          className={`block h-full ${acima ? 'bg-status-danger' : 'bg-primary'}`}
          style={{ width: `${String(Math.min(100, percentual))}%` }}
        />
      </span>
      <span className={`text-xs tabular-nums ${acima ? 'font-semibold text-status-danger' : ''}`}>{percentual}%</span>
    </span>
  );
}

function Situacao({ estado, palavra }: ReturnType<typeof situacaoDoMes>) {
  if (estado === 'neutro') return <span className="text-muted-foreground">{palavra}</span>;
  return <SeloDeStatus estado={estado} palavra={palavra} />;
}

function LinhaDoMes(props: {
  readonly mes: MesDoCronogramaDaTelaDePlanos;
  readonly sistema: string;
  readonly capacidade: number;
}) {
  const { mes, sistema } = props;
  const entram = somar(mes.entram, sistema);
  const saem = somar(mes.saem, sistema);
  const atual = mes.emAndamento === 'sim';
  return (
    <tr className={`border-t border-border ${atual ? 'bg-secondary' : ''}`}>
      <th scope="row" className={`px-3 py-2 text-left ${atual ? 'font-bold' : 'font-normal'}`}>
        {mes.mes}
      </th>
      <td className="px-3 py-2 text-right">{entram === 0 ? '—' : numero(entram)}</td>
      <td className="px-3 py-2 text-right">{numero(mes.emTerminacao)}</td>
      <td className="px-3 py-2">
        <Ocupacao percentual={ocupacaoDoMes(mes, props.capacidade)} />
      </td>
      <td className="px-3 py-2 text-right">{saem === 0 ? '—' : numero(saem)}</td>
      <td className="px-3 py-2 text-right">{mes.realizado === null ? '—' : numero(somar(mes.realizado, sistema))}</td>
      <td className="px-3 py-2">
        <Situacao {...situacaoDoMes(mes, sistema, props.capacidade)} />
      </td>
    </tr>
  );
}

function Rodape(props: {
  readonly meses: readonly MesDoCronogramaDaTelaDePlanos[];
  readonly sistema: string;
  readonly capacidade: number;
}) {
  const totais = totaisDoCronograma(props.meses, props.sistema);
  const ultimo =
    [...props.meses]
      .reverse()
      .find((mes) => mes.realizado !== null)
      ?.mes.split('/')[0] ?? '';
  return (
    <tfoot className="border-t-2 border-foreground font-semibold tabular-nums">
      <tr>
        <th scope="row" className="px-3 py-2 text-left">
          Total
        </th>
        <td className="px-3 py-2 text-right">{numero(totais.entram)}</td>
        <td className="px-3 py-2 text-right text-muted-foreground">pico {numero(totais.pico)}</td>
        <td className="px-3 py-2 text-muted-foreground">capacidade {numero(props.capacidade)} cab</td>
        <td className="px-3 py-2 text-right">{numero(totais.saem)}</td>
        <td className="px-3 py-2 text-right">{numero(totais.realizado)}</td>
        <td className="px-3 py-2 text-[13px] text-muted-foreground">
          real × plano até {ultimo}: {percentualComSinal(totais.realizado, totais.planoMedido)}
        </td>
      </tr>
    </tfoot>
  );
}

const COLUNAS = [
  ['Mês', ''],
  ['Entram', 'text-right'],
  ['Em terminação', 'text-right'],
  ['Ocupação do confinamento', ''],
  ['Saem p/ abate · plano', 'text-right'],
  ['Realizado', 'text-right'],
  ['Situação', ''],
] as const;

function AlertaDeCapacidade(props: { readonly pico: number; readonly capacidade: number; readonly mes: string }) {
  if (props.pico <= props.capacidade) return null;
  return (
    <p
      role="status"
      className="flex items-center gap-2 border border-status-warning bg-status-warning-soft px-3 py-2 text-sm font-semibold text-status-warning"
    >
      <TriangleAlert aria-hidden="true" className="size-4" />
      Atenção · Confinamento: pico {numero(props.pico)} × capacidade {numero(props.capacidade)} cab em {props.mes}
    </p>
  );
}

function NavegacaoDePeriodo(props: { readonly periodo: string; readonly aoMudar: () => void }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Período">
      <Botao
        variante="secundario"
        aria-label="12 meses anteriores"
        onClick={props.aoMudar}
        className="size-10 justify-center px-0"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
      </Botao>
      <span className="flex h-10 items-center border border-input bg-card px-3 text-sm font-medium">
        {props.periodo}
      </span>
      <Botao
        variante="secundario"
        aria-label="Próximos 12 meses"
        onClick={props.aoMudar}
        className="size-10 justify-center px-0"
      >
        <ChevronRight aria-hidden="true" className="size-4" />
      </Botao>
    </div>
  );
}

export function CronogramaDeAbates(props: {
  readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos;
  readonly sistema: string;
  readonly aoMudarSistema: (sistema: string) => void;
  readonly aoMudarPeriodo: () => void;
}) {
  const { conteudo, sistema } = props;
  const capacidade = conteudo.capacidadeDoConfinamento;
  const pico = totaisDoCronograma(conteudo.meses, sistema).pico;
  const mesDoPico = conteudo.meses.find((mes) => mes.emTerminacao === pico)?.mes ?? '';
  const opcoes = conteudo.sistemas.map((item) => ({ valor: item.id, rotulo: item.nome }));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <Seletor
          rotulo="Sistema"
          valor={sistema}
          aoMudar={props.aoMudarSistema}
          opcoes={[{ valor: TODOS_OS_SISTEMAS, rotulo: 'Todos os sistemas' }, ...opcoes]}
        />
        <NavegacaoDePeriodo periodo={conteudo.periodo} aoMudar={props.aoMudarPeriodo} />
        <AlertaDeCapacidade pico={pico} capacidade={capacidade} mes={mesDoPico} />
      </div>
      <div className="overflow-x-auto border border-border bg-card">
        <table aria-label="Cronograma de abates" className="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead className="bg-secondary text-xs font-semibold">
            <tr>
              {COLUNAS.map(([titulo, alinhamento]) => (
                <th key={titulo} scope="col" className={`px-3 py-2.5 ${alinhamento}`}>
                  {titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {conteudo.meses.map((mes) => (
              <LinhaDoMes key={mes.mes} mes={mes} sistema={sistema} capacidade={capacidade} />
            ))}
          </tbody>
          <Rodape meses={conteudo.meses} sistema={sistema} capacidade={capacidade} />
        </table>
      </div>
    </div>
  );
}
