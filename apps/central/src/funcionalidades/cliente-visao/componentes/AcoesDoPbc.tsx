import { Botao } from '@central/ui';
import { Calendar, Check, Download, Eye, Square } from 'lucide-react';
import type { VisaoDoPbc } from './BlocoDoPbc.tsx';

export function AcoesDoPbc(props: {
  readonly periodo: string;
  readonly visao: VisaoDoPbc;
  readonly comparar: 'sim' | 'nao';
  readonly aoPeriodo: () => void;
  readonly aoComparar: () => void;
  readonly aoVisao: () => void;
  readonly aoExportar: () => void;
}) {
  const ComparaIcone = props.comparar === 'sim' ? Check : Square;
  return (
    <>
      <Botao variante="secundario" onClick={props.aoPeriodo}>
        <Calendar aria-hidden="true" className="size-4" />
        {props.periodo}
      </Botao>
      <Botao variante="secundario" aria-pressed={props.comparar === 'sim'} onClick={props.aoComparar}>
        <ComparaIcone aria-hidden="true" className="size-4" />
        Comparar com a entrada
      </Botao>
      <Botao variante="secundario" aria-pressed={props.visao === 'cliente'} onClick={props.aoVisao}>
        <Eye aria-hidden="true" className="size-4" />
        {props.visao === 'cliente' ? 'Voltar à visão da equipe' : 'Ver como o cliente'}
      </Botao>
      <Botao onClick={props.aoExportar}>
        <Download aria-hidden="true" className="size-4" />
        {props.visao === 'cliente' ? 'Baixar PDF' : 'Exportar PDF'}
      </Botao>
    </>
  );
}
