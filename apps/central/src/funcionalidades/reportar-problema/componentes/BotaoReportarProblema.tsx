import { Botao } from '@central/ui';
import { LifeBuoy } from 'lucide-react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { usePainelDoChamado } from '../dados/usePainelDoChamado.ts';
import type { PortasDoReportarProblema } from '../portas.ts';
import { PainelDoChamado } from './PainelDoChamado.tsx';

export type DensidadeDoReportarProblema = 'escritorio' | 'campo';

const TAMANHO: Readonly<Record<DensidadeDoReportarProblema, string>> = {
  escritorio: 'min-h-11',
  campo: 'min-h-12 text-base',
};

const ROTULO: Readonly<Record<DensidadeDoReportarProblema, string>> = {
  escritorio: '',
  campo: 'max-sm:sr-only',
};

export function ReportarProblema(props: {
  readonly portas: PortasDoReportarProblema;
  readonly densidade: DensidadeDoReportarProblema;
}) {
  const painel = usePainelDoChamado(props.portas.aparelho);
  return (
    <>
      <Botao
        variante="secundario"
        className={TAMANHO[props.densidade]}
        carregando={painel.capturando}
        textoCarregando="Capturando a tela…"
        aria-haspopup="dialog"
        onClick={painel.abrir}
      >
        <LifeBuoy aria-hidden size={props.densidade === 'campo' ? 24 : 20} />
        <span className={ROTULO[props.densidade]}>Reportar problema</span>
      </Botao>
      {painel.aberto ? <PainelDoChamado portas={props.portas} painel={painel} /> : null}
    </>
  );
}

export function BotaoReportarProblema({ densidade }: { readonly densidade: DensidadeDoReportarProblema }) {
  const { reportarProblema } = useCasosDeUso();
  return <ReportarProblema portas={reportarProblema} densidade={densidade} />;
}
