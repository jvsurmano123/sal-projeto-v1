import type { EpocaDoPlanejamento } from '@central/aplicacao';
import type { BalancoDaEpoca, Epoca } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { comOrigem, comSinal, inteiro, percentual, periodoDaEpoca, toneladas } from '../exibicao.ts';

const CEM = 100;

const NOME_DA_EPOCA: Readonly<Record<Epoca, string>> = { aguas: 'Águas', seca: 'Seca' };

const DA_EPOCA: Readonly<Record<Epoca, string>> = { aguas: 'das águas', seca: 'da seca' };

const NA_EPOCA: Readonly<Record<Epoca, string>> = { aguas: 'nas águas', seca: 'na seca' };

const COR_DA_EPOCA: Readonly<Record<Epoca, string>> = { aguas: 'text-status-info', seca: 'text-status-warning' };

export type PropsDoCartaoDaEpoca = {
  readonly epoca: Epoca;
  readonly balanco: BalancoDaEpoca;
  readonly periodo: EpocaDoPlanejamento;
  readonly ano: number;
  readonly primeiroMes: number;
};

function largura(valor: number, maior: number): string {
  return `${String(maior <= 0 ? 0 : (valor / maior) * CEM)}%`;
}

function Rotulo({ texto }: { readonly texto: string }) {
  return <span className="w-[76px] shrink-0 text-[13px] leading-4 text-muted-foreground">{texto}</span>;
}

function Valor({ texto }: { readonly texto: string }) {
  return (
    <span className="w-[84px] shrink-0 text-right text-sm leading-[18px] font-semibold text-foreground tabular-nums">
      {texto}
    </span>
  );
}

function GraficoDaEpoca({ balanco, nome }: { readonly balanco: BalancoDaEpoca; readonly nome: string }) {
  const { ofertaEmKgMs: oferta, demandaEmKgMs: demanda } = balanco;
  const maior = Math.max(oferta, demanda);
  const deficit = Math.max(demanda - oferta, 0);
  const demandaEmT = comOrigem(`${inteiro(toneladas(demanda))} t`, balanco.origem);
  return (
    <figure
      aria-label={`Oferta × demanda ${nome}: oferta ${inteiro(toneladas(oferta))} t MS, demanda ${demandaEmT} MS`}
      className="m-0 flex flex-col gap-2"
    >
      <div className="flex items-center gap-3">
        <Rotulo texto="Oferta" />
        <div className="flex h-5 grow" aria-hidden="true">
          <span
            data-serie="oferta"
            className="h-5 border-t-2 border-chart-1 bg-chart-1/18"
            style={{ width: largura(oferta, maior) }}
          />
          {deficit > 0 ? (
            <span
              data-serie="deficit"
              className="h-5 bg-status-danger-soft"
              style={{ width: largura(deficit, maior) }}
            />
          ) : null}
        </div>
        <Valor texto={`${inteiro(toneladas(oferta))} t`} />
      </div>
      <div className="flex items-center gap-3">
        <Rotulo texto="Demanda" />
        <div className="flex h-5 grow" aria-hidden="true">
          <span
            data-serie="demanda"
            className="h-5 border-2 border-foreground"
            style={{ width: largura(demanda, maior) }}
          />
        </div>
        <Valor texto={demandaEmT} />
      </div>
    </figure>
  );
}

function Saldo({ balanco }: { readonly balanco: BalancoDaEpoca }) {
  const { saldoEmKgMs: saldo, ofertaEmKgMs: oferta, demandaEmKgMs: demanda } = balanco;
  const sobra = saldo >= 0;
  const base = sobra ? oferta : demanda;
  const fracao = base <= 0 ? 0 : Math.abs(saldo) / base;
  const detalhe = sobra
    ? `t MS de saldo · ${percentual(fracao, 0)} da oferta`
    : `t MS de déficit · ${percentual(fracao, 0)} da demanda`;
  return (
    <p className="flex items-baseline gap-2 border-t border-border pt-3">
      <span
        className={`text-[32px] leading-[38px] font-semibold whitespace-pre tabular-nums ${sobra ? 'text-status-ok' : 'text-status-danger'}`}
      >
        {comOrigem(comSinal(toneladas(saldo)), balanco.origem)}
      </span>
      <span className="text-sm leading-[18px] text-muted-foreground">{detalhe}</span>
    </p>
  );
}

export function CartaoDaEpoca({ epoca, balanco, periodo, ano, primeiroMes }: PropsDoCartaoDaEpoca) {
  const sobra = balanco.saldoEmKgMs >= 0;
  const nome = NOME_DA_EPOCA[epoca];
  return (
    <section
      aria-label={`Balanço ${DA_EPOCA[epoca]}`}
      className={`flex grow basis-0 flex-col gap-4 border border-t-3 border-border bg-card px-6 py-5 ${sobra ? 'border-t-status-ok' : 'border-t-status-danger'}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <h3 className={`text-xs leading-4 font-semibold tracking-[0.1em] uppercase ${COR_DA_EPOCA[epoca]}`}>
            {nome}
          </h3>
          <p className="text-titulo-3 font-semibold text-foreground">{periodoDaEpoca(periodo, ano, primeiroMes)}</p>
        </div>
        <SeloDeStatus estado={sobra ? 'ok' : 'danger'} palavra={sobra ? 'Sobra capim' : 'Falta capim'} />
      </div>
      <GraficoDaEpoca balanco={balanco} nome={NA_EPOCA[epoca]} />
      <Saldo balanco={balanco} />
    </section>
  );
}
