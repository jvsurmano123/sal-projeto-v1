import { SeloDeStatus } from '@central/ui';
import type { EstadoDaEntrega, EstadoDaPrevia } from '../dados/useEntregaDoDocumento.ts';
import { formatarInstante, mensagemDaFalha } from '../textos.ts';

function Falha(props: { readonly mensagem: string }) {
  return (
    <p role="alert" className="text-sm leading-5 text-destructive">
      {props.mensagem}
    </p>
  );
}

export function SituacaoDaEntrega(props: { readonly entrega: EstadoDaEntrega; readonly versao: number }) {
  const { entrega } = props;
  if (entrega.tipo === 'falhou') return <Falha mensagem={mensagemDaFalha(entrega.falha, props.versao)} />;
  if (entrega.tipo !== 'entregue') return null;
  return (
    <p role="status" className="flex flex-wrap items-center gap-2 text-sm leading-5 text-foreground">
      <SeloDeStatus estado="ok" palavra={`Entregue v${String(props.versao)}`} />
      <span>em {formatarInstante(entrega.entrega.entregueEm)} · PDF guardado; o cliente vê só a versão entregue.</span>
    </p>
  );
}

export function PreviaDoPdf(props: { readonly previa: EstadoDaPrevia; readonly versao: number }) {
  const { previa } = props;
  switch (previa.tipo) {
    case 'nenhuma':
      return null;
    case 'gerando':
      return (
        <div role="status" aria-busy="true" className="flex flex-col gap-2">
          <span className="text-sm leading-5 text-muted-foreground">Gerando a prévia…</span>
          <span
            aria-hidden="true"
            className="h-[560px] animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none"
          />
        </div>
      );
    case 'falhou':
      return <Falha mensagem={mensagemDaFalha(previa.falha, props.versao)} />;
    case 'pronta':
      return (
        <section aria-label="Prévia do PDF" className="flex flex-col gap-2">
          <h2 className="font-display text-titulo-2 font-semibold text-foreground">Prévia do PDF</h2>
          <iframe
            title="Prévia do PDF"
            src={previa.endereco}
            className="h-[720px] w-full border border-border bg-card"
          />
        </section>
      );
  }
}
