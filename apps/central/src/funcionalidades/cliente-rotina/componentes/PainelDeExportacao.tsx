import { Botao } from '@central/ui';

const SAIDAS = ['Auditoria (PDF)', 'Desvios (PDF)', 'Planilha (XLSX)'] as const;

export function PainelDeExportacao(props: { readonly vazio: 'sim' | 'nao'; readonly aoExportar: () => void }) {
  return (
    <div role="group" aria-label="Exportar" className="flex flex-wrap items-center gap-2">
      <span className="text-[13px] leading-4 font-medium text-muted-foreground">Exportar</span>
      {SAIDAS.map((saida) => (
        <Botao key={saida} variante="secundario" disabled={props.vazio === 'sim'} onClick={props.aoExportar}>
          {saida}
        </Botao>
      ))}
    </div>
  );
}
