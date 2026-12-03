import type { DadosDaRetrospectivaDaTelaDeDocumentos } from '@central/aplicacao';
import { Info } from 'lucide-react';
import { decimalPtBr, inteiroPtBr } from '../../cliente/index.ts';

function desvioEmTexto(percentual: number) {
  if (percentual === 0) return 'conforme o planejado';
  return `${String(Math.abs(percentual))}% ${percentual < 0 ? 'abaixo' : 'acima'} do planejado`;
}

export function TextoDaRetrospectiva({ conteudo }: { readonly conteudo: DadosDaRetrospectivaDaTelaDeDocumentos }) {
  const estimada = conteudo.lotesSemPesagem > 0;
  return (
    <>
      <h3 className="font-display text-2xl leading-[30px] font-semibold text-foreground">{`O ano da ${conteudo.fazenda}`}</h3>
      <p className="text-base leading-6 text-foreground">
        {`Em ${String(conteudo.ano)} a fazenda saiu de `}
        <strong>{inteiroPtBr(conteudo.cabecasNoInicio)}</strong>
        {' para '}
        <strong>{`${inteiroPtBr(conteudo.cabecasNoFim)} cabeças`}</strong>
        {' e abateu '}
        <strong>{`${inteiroPtBr(conteudo.abates)} bois`}</strong>
        {` pelo Plano Tático, ${desvioEmTexto(conteudo.desvioDoPlanoPercentual)}. A lotação ficou em `}
        <strong>{`${estimada ? '≈ ' : ''}${decimalPtBr(conteudo.lotacaoUaPorHa, 2)} UA/ha`}</strong>
        {estimada ? ` (estimada: ${String(conteudo.lotesSemPesagem)} lotes sem pesagem)` : ''}
        {`. ${conteudo.fechamentoDoAno}`}
      </p>
      <p className="flex items-center gap-2 border-l-3 border-status-info bg-status-info-soft px-4 py-3 text-sm leading-5 font-medium text-status-info">
        <Info aria-hidden="true" className="size-4 shrink-0" />
        Gerado pela Central a partir dos dados do ano · confira antes de entregar
      </p>
    </>
  );
}
