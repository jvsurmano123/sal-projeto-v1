import { SeloDeStatus } from '@central/ui';
import type { DocumentoDaFazenda } from '../tipos.ts';

function SeloDoDocumento({ documento }: { readonly documento: DocumentoDaFazenda }) {
  if (documento.situacao === 'em_dia') return <SeloDeStatus estado="ok" palavra="Em dia" />;
  if (documento.situacao === 'vencido') return <SeloDeStatus estado="danger" palavra="Vencido" />;
  const prazo = documento.diasParaVencer === null ? '' : ` em ${String(documento.diasParaVencer)} d`;
  return <SeloDeStatus estado="warning" palavra={`Vence${prazo}`} />;
}

const CABECALHO = 'text-xs leading-4 font-semibold text-muted-foreground';

function LinhaDoDocumento({ documento }: { readonly documento: DocumentoDaFazenda }) {
  return (
    <li className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2">
      <p className="min-w-0 grow basis-full text-sm leading-[18px] font-medium md:basis-0">
        {documento.nome}
        {documento.ligacao === null ? null : (
          <span className="font-normal text-muted-foreground"> · {documento.ligacao}</span>
        )}
      </p>
      <p className="text-sm leading-[18px] text-muted-foreground md:w-[130px] md:shrink-0">{documento.tipo}</p>
      <p
        className={`text-sm leading-[18px] tabular-nums md:w-[110px] md:shrink-0 ${documento.validade === null ? 'text-muted-foreground' : ''}`}
      >
        {documento.validade ?? 'sem validade'}
      </p>
      <p className="whitespace-nowrap md:w-[170px] md:shrink-0">
        <SeloDoDocumento documento={documento} />
      </p>
    </li>
  );
}

export function CofreDeDocumentos({ documentos }: { readonly documentos: ReadonlyArray<DocumentoDaFazenda> }) {
  return (
    <section
      aria-label="Cofre de documentos"
      className="flex min-w-0 grow flex-col border border-border bg-card lg:basis-0"
    >
      <div aria-hidden="true" className="hidden h-10 items-center gap-4 bg-secondary px-4 md:flex">
        <span className={`${CABECALHO} grow basis-0`}>Documento</span>
        <span className={`${CABECALHO} w-[130px] shrink-0`}>Tipo</span>
        <span className={`${CABECALHO} w-[110px] shrink-0`}>Validade</span>
        <span className={`${CABECALHO} w-[170px] shrink-0`}>Situação</span>
      </div>
      <ul className="[&>li:first-child]:md:border-t">
        {documentos.map((documento) => (
          <LinhaDoDocumento key={documento.id} documento={documento} />
        ))}
      </ul>
    </section>
  );
}
