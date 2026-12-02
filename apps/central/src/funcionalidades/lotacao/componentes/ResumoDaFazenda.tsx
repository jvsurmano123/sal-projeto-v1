import type { CadastroDaLotacao, LotacaoConsultada, LotacaoDoConjunto } from '@central/aplicacao';
import { paraUaPorHectare, type ClassificacaoDeLotacao, type KgPvPorHa } from '@central/dominio';
import type { LotacaoNasEpocas } from '../dados/useLotacaoDaFazenda.ts';
import { comOrigem, comSinal, decimal, inteiro, nomeDaEpoca, outraEpoca } from '../exibicao.ts';
import { CartaoDaRelacao, relacaoDoConjunto } from './CartaoDaRelacao.tsx';

const COR_DA_FAIXA: Record<ClassificacaoDeLotacao['faixa'], string> = {
  verde: 'text-status-ok',
  amarelo: 'text-status-warning',
  vermelho: 'text-status-danger',
};

function SuporteDaEpoca({
  rotulo,
  cor,
  suporte,
}: {
  readonly rotulo: string;
  readonly cor: string;
  readonly suporte: KgPvPorHa;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className={`text-xs leading-4 font-semibold tracking-[0.1em] uppercase ${cor}`}>{rotulo}</p>
      <p className="text-[28px] leading-8 font-semibold text-foreground tabular-nums">{inteiro(suporte)}</p>
      <p className="text-[13px] leading-4 whitespace-pre text-muted-foreground tabular-nums">
        {`kg PV/ha · ${decimal(paraUaPorHectare(suporte))} UA/ha`}
      </p>
    </div>
  );
}

function FraseDaOutraEpoca({ outra }: { readonly outra: LotacaoConsultada }) {
  if (!outra.fazenda.ok) return null;
  const fazenda = outra.fazenda.valor;
  return (
    <p className="text-[13px] leading-[18px] text-foreground">
      {`Com o rebanho de hoje, ${outra.referencia.epoca === 'aguas' ? 'as águas ficam' : 'a seca fica'} em `}
      <span className={`font-semibold ${COR_DA_FAIXA[fazenda.classificacao.faixa]}`}>{relacaoDoConjunto(fazenda)}</span>
      {' do suporte.'}
    </p>
  );
}

function rotuloDaEpoca(nome: string, dias: number | undefined): string {
  return dias === undefined ? nome : `${nome} · ${String(dias)} d`;
}

function CartaoDoSuporte({
  fazenda,
  outra,
  epocas,
}: {
  readonly fazenda: LotacaoDoConjunto;
  readonly outra: LotacaoConsultada;
  readonly epocas: CadastroDaLotacao['epocas'];
}) {
  return (
    <section
      aria-label="Suporte da fazenda"
      className="flex grow basis-0 flex-col gap-3 border border-border bg-card px-6 py-5"
    >
      <p className="text-rotulo font-medium text-muted-foreground">
        {`Suporte da fazenda · ${inteiro(fazenda.areaEfetivaEmUso)} ha de área efetiva`}
      </p>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <SuporteDaEpoca
          rotulo={rotuloDaEpoca('Águas', epocas?.aguas.dias)}
          cor="text-status-info"
          suporte={fazenda.suporteNasEpocas.nasAguas}
        />
        <span aria-hidden="true" className="w-px shrink-0 bg-border" />
        <SuporteDaEpoca
          rotulo={rotuloDaEpoca('Seca', epocas?.seca.dias)}
          cor="text-status-warning"
          suporte={fazenda.suporteNasEpocas.naSeca}
        />
      </div>
      <FraseDaOutraEpoca outra={outra} />
    </section>
  );
}

function corDoSaldo(cabecas: number): string {
  return cabecas < 0 ? 'text-status-danger' : 'text-status-ok';
}

function SaldoDaEpoca({
  lotacao,
  destaque,
}: {
  readonly lotacao: LotacaoConsultada;
  readonly destaque: 'principal' | 'secundario';
}) {
  const epoca = lotacao.referencia.epoca;
  const tamanho = destaque === 'principal' ? 'text-[28px] leading-8' : 'text-xl leading-6';
  if (!lotacao.fazenda.ok || lotacao.fazenda.valor.saldoEmCabecas.situacao === 'sem_gado') {
    return (
      <p className="text-[13px] leading-4 text-muted-foreground">{`sem gado para o saldo ${epoca === 'aguas' ? 'nas' : 'na'} ${nomeDaEpoca(epoca)}`}</p>
    );
  }
  const { cabecas, origem } = lotacao.fazenda.valor.saldoEmCabecas;
  const verbo = cabecas < 0 ? 'passam' : 'cabem a mais';
  return (
    <div className="flex flex-col gap-0.5">
      <p className={`${tamanho} font-semibold whitespace-pre tabular-nums ${corDoSaldo(cabecas)}`}>
        {comOrigem(comSinal(cabecas), origem)}
      </p>
      <p className="text-[13px] leading-4 text-muted-foreground tabular-nums">
        {`${verbo} ${epoca === 'aguas' ? 'nas' : 'na'} ${nomeDaEpoca(epoca)} · ${inteiro(lotacao.fazenda.valor.cabecas)} cab hoje`}
      </p>
    </div>
  );
}

export function ResumoDaFazenda({
  epocas,
  epoca,
}: {
  readonly epocas: LotacaoNasEpocas;
  readonly epoca: 'aguas' | 'seca';
}) {
  const atual = epocas[epoca];
  const outra = epocas[outraEpoca(epoca)];
  return (
    <div className="flex flex-col gap-4 md:flex-row">
      <CartaoDaRelacao lotacao={atual} />
      {atual.fazenda.ok ? (
        <CartaoDoSuporte fazenda={atual.fazenda.valor} outra={outra} epocas={atual.cadastro.epocas} />
      ) : null}
      <section
        aria-label="Saldo em cabeças"
        className="flex grow-[0.8] basis-0 flex-col gap-3 border border-border bg-card px-6 py-5"
      >
        <p className="text-rotulo font-medium text-muted-foreground">Saldo em cabeças</p>
        <SaldoDaEpoca lotacao={atual} destaque="principal" />
        <SaldoDaEpoca lotacao={outra} destaque="secundario" />
      </section>
    </div>
  );
}
