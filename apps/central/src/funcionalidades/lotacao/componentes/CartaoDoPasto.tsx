import type { LotacaoDoPastoConsultada, PastoNoCadastroDaLotacao } from '@central/aplicacao';
import { celulasDaLotacao } from './CelulasDoPasto.tsx';
import { Recomendacao, subtituloDoPasto, type PropsDaLinhaDoPasto } from './LinhaDoPasto.tsx';

function suporteDoPasto(pasto: LotacaoDoPastoConsultada): string | undefined {
  if (pasto.situacao === 'sem_parametros') return undefined;
  const { nasAguas, naSeca } = pasto.suporteNasEpocas;
  return `suporte ${Math.round(nasAguas).toLocaleString('pt-BR')} águas · ${Math.round(naSeca).toLocaleString('pt-BR')} seca kg PV/ha`;
}

export function CartaoDoPasto(
  props: PropsDaLinhaDoPasto & { readonly cadastro: PastoNoCadastroDaLotacao | undefined },
) {
  const { pasto, cadastro } = props;
  const celulas = celulasDaLotacao(pasto, cadastro?.vedadoAte);
  const suporte = suporteDoPasto(pasto);
  return (
    <li className="flex flex-col gap-2 border border-border bg-card px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-base leading-6 font-semibold text-foreground">{pasto.nome}</h4>
        {celulas.faixa}
      </div>
      <p className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
        {subtituloDoPasto(pasto, cadastro)}
      </p>
      {suporte === undefined ? null : (
        <p className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">{suporte}</p>
      )}
      <div className="flex items-center justify-between gap-2 text-[13px] leading-[18px]">
        <span className="text-muted-foreground">Saldo</span>
        {celulas.saldo}
      </div>
      <Recomendacao pasto={pasto} modo={props.modo} texto={props.texto} aoEscrever={props.aoEscrever} />
    </li>
  );
}
