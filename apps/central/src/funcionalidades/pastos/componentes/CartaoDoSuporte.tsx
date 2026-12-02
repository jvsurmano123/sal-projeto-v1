import type { AjusteDoPastoConferido, LotacaoDoPastoConsultada } from '@central/aplicacao';
import { paraUaPorHectare, type KgPvPorHa } from '@central/dominio';
import { comSinal, numero, percentual } from './formatos.ts';
import { nomeDaEpoca } from './textos.ts';

const SOBRETITULO = 'text-xs leading-4 font-semibold tracking-[0.1em] uppercase tabular-nums';

function Valor(props: {
  readonly titulo: string;
  readonly cor: string;
  readonly valor: KgPvPorHa | undefined;
  readonly corDoValor?: string | undefined;
}) {
  return (
    <div className="flex flex-1 flex-col gap-0.5">
      <span className={`${SOBRETITULO} ${props.cor}`}>{props.titulo}</span>
      <span className={`text-2xl leading-[30px] font-semibold tabular-nums ${props.corDoValor ?? 'text-foreground'}`}>
        {props.valor === undefined ? '—' : numero(props.valor)}
      </span>
      <span className="text-xs leading-4 text-muted-foreground tabular-nums">
        kg PV/ha{props.valor === undefined ? '' : ` · ${numero(paraUaPorHectare(props.valor), 2)} UA/ha`}
      </span>
    </div>
  );
}

const COR_DA_CARGA = {
  verde: 'text-status-ok',
  amarelo: 'text-status-warning',
  vermelho: 'text-status-danger',
} as const;

function ContaDoSuporte({ conferido }: { readonly conferido: AjusteDoPastoConferido }) {
  const { parametros, suporte } = conferido;
  return (
    <div className="flex flex-col gap-1 bg-secondary px-3 py-2.5 text-[13px] leading-[18px] tabular-nums text-foreground">
      <p>
        Águas = ({numero(suporte.producaoEfetiva)} − {numero(parametros.diferimento)}) ÷{' '}
        {numero(parametros.diasDeSafra)} dias ÷ {percentual(parametros.ofertaDeForragemNasAguas)} ={' '}
        {numero(suporte.nasAguas)} kg PV/ha
      </p>
      <p>
        Seca = {numero(parametros.diferimento)} ÷ dias da seca ÷ {percentual(parametros.ofertaDeForragemNaSeca)} ={' '}
        {numero(suporte.naSeca)} kg PV/ha
      </p>
    </div>
  );
}

function SaldoDeHoje({ lotacao }: { readonly lotacao: LotacaoDoPastoConsultada }) {
  if (lotacao.situacao !== 'calculada' || lotacao.lotacao.situacao !== 'ocupado') return null;
  const { saldoEmCabecas, pesoMedio } = lotacao.lotacao;
  const estimado = saldoEmCabecas.origem === 'estimado' ? '≈ ' : '';
  return (
    <p className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
      Saldo hoje: {estimado}
      {comSinal(saldoEmCabecas.cabecas)} cab (peso do lote, {numero(pesoMedio.quilos)} kg)
    </p>
  );
}

type ValoresDoSuporte = {
  readonly nasAguas: KgPvPorHa | undefined;
  readonly naSeca: KgPvPorHa | undefined;
  readonly carga: KgPvPorHa | undefined;
  readonly corDaCarga: string | undefined;
};

function cargaDoPasto(lotacao: LotacaoDoPastoConsultada): Pick<ValoresDoSuporte, 'carga' | 'corDaCarga'> {
  if (lotacao.situacao !== 'calculada' || lotacao.lotacao.situacao !== 'ocupado') {
    return { carga: undefined, corDaCarga: undefined };
  }
  const ocupado = lotacao.lotacao;
  return { carga: ocupado.carga.kgPvPorHa, corDaCarga: COR_DA_CARGA[ocupado.classificacao.faixa] };
}

function valoresDoSuporte(
  lotacao: LotacaoDoPastoConsultada,
  previa: AjusteDoPastoConferido | undefined,
): ValoresDoSuporte {
  const suporte = previa?.suporte ?? (lotacao.situacao === 'calculada' ? lotacao.suporteNasEpocas : undefined);
  return { nasAguas: suporte?.nasAguas, naSeca: suporte?.naSeca, ...cargaDoPasto(lotacao) };
}

export type EstadoDoFormulario = 'alterado' | 'igual_ao_salvo';

export function CartaoDoSuporte(props: {
  readonly lotacao: LotacaoDoPastoConsultada;
  readonly previa: AjusteDoPastoConferido | undefined;
  readonly formulario: EstadoDoFormulario;
}) {
  const { previa } = props;
  const valores = valoresDoSuporte(props.lotacao, previa);
  return (
    <section
      aria-labelledby="titulo-do-suporte"
      className="flex flex-1 flex-col gap-3.5 border border-border bg-card px-6 py-5"
    >
      <h3 id="titulo-do-suporte" className="text-titulo-3 font-semibold text-foreground">
        Suporte e carga deste pasto
      </h3>
      {props.formulario === 'alterado' && previa !== undefined ? (
        <p role="status" className="text-[13px] leading-4 font-medium text-status-warning">
          Suporte novo com o ajuste, antes de salvar
        </p>
      ) : null}
      <div className="flex gap-5">
        <Valor titulo={nomeDaEpoca('aguas')} cor="text-status-info" valor={valores.nasAguas} />
        <Valor titulo={nomeDaEpoca('seca')} cor="text-status-warning" valor={valores.naSeca} />
        <Valor titulo="Carga hoje" cor="text-muted-foreground" valor={valores.carga} corDoValor={valores.corDaCarga} />
      </div>
      {previa === undefined ? null : <ContaDoSuporte conferido={previa} />}
      <SaldoDeHoje lotacao={props.lotacao} />
    </section>
  );
}
