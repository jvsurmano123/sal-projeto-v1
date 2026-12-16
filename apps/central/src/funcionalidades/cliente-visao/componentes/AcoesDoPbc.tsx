import { Botao } from '@central/ui';
import { Calendar, Check, Download, Eye, Square } from 'lucide-react';
import type { VisaoDoPbc } from './BlocoDoPbc.tsx';

export function AcoesDoPbc(props: {
  readonly periodo: string;
  readonly visao: VisaoDoPbc;
  readonly comparar: 'sim' | 'nao';
  readonly aoComparar: () => void;
  readonly aoVisao: () => void;
  readonly aoExportar?: () => void;
  readonly exportando: 'sim' | 'nao';
}) {
  const rotuloDoPdf = props.visao === 'cliente' ? 'Baixar PDF' : 'Exportar PDF';
  const ComparaIcone = props.comparar === 'sim' ? Check : Square;
  return (
    <>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Calendar aria-hidden="true" className="size-4 shrink-0" />
        <span>
          <span className="font-medium text-foreground">{props.periodo}</span> · O PBC mostra o período atual; outros
          períodos virão numa próxima versão.
        </span>
      </p>
      <Botao variante="secundario" aria-pressed={props.comparar === 'sim'} onClick={props.aoComparar}>
        <ComparaIcone aria-hidden="true" className="size-4" />
        Comparar com a entrada
      </Botao>
      <Botao variante="secundario" aria-pressed={props.visao === 'cliente'} onClick={props.aoVisao}>
        <Eye aria-hidden="true" className="size-4" />
        {props.visao === 'cliente' ? 'Voltar à visão da equipe' : 'Ver como o cliente'}
      </Botao>
      {props.aoExportar === undefined ? null : (
        <Botao onClick={props.aoExportar} disabled={props.exportando === 'sim'}>
          <Download aria-hidden="true" className="size-4" />
          {props.exportando === 'sim' ? 'Gerando PDF…' : rotuloDoPdf}
        </Botao>
      )}
    </>
  );
}
