import type { LotacaoDoPastoConsultada, PastoNoCadastroDaLotacao } from '@central/aplicacao';
import type { Epoca } from '@central/dominio';
import { decimal } from '../exibicao.ts';
import { cabecasDoPasto, estaForaDaFaixa } from '../pastosDaTabela.ts';
import { celulasDaLotacao, Numero, NumeroDoSuporte } from './CelulasDoPasto.tsx';

export type ModoDaRecomendacao = 'editar' | 'ler';

export type PropsDaLinhaDoPasto = {
  readonly pasto: LotacaoDoPastoConsultada;
  readonly cadastro: PastoNoCadastroDaLotacao | undefined;
  readonly epoca: Epoca;
  readonly modo: ModoDaRecomendacao;
  readonly texto: string;
  readonly aoEscrever: (pastoId: string, texto: string) => void;
};

const CELULA = 'px-1.5 py-2.5 align-middle';

function SuporteDaColuna({
  pasto,
  coluna,
  epoca,
}: {
  readonly pasto: LotacaoDoPastoConsultada;
  readonly coluna: Epoca;
  readonly epoca: Epoca;
}) {
  if (pasto.situacao === 'sem_parametros') return <Numero principal="—" detalhe="a revisar" />;
  if (coluna === epoca && pasto.lotacao.situacao === 'vedado') return <Numero principal="—" detalhe="vedado" />;
  const suporte = coluna === 'aguas' ? pasto.suporteNasEpocas.nasAguas : pasto.suporteNasEpocas.naSeca;
  return <NumeroDoSuporte suporte={suporte} forte={coluna === epoca ? 'sim' : 'nao'} />;
}

export function subtituloDoPasto(pasto: LotacaoDoPastoConsultada, cadastro: PastoNoCadastroDaLotacao | undefined) {
  const cabecas = cabecasDoPasto(pasto);
  return [cadastro?.retiro.nome, cadastro?.forrageira?.nome, cabecas === 0 ? 'vazio' : `${String(cabecas)} cab`]
    .filter((parte) => parte !== undefined)
    .join(' · ');
}

export function Recomendacao({ pasto, modo, texto, aoEscrever }: Omit<PropsDaLinhaDoPasto, 'epoca' | 'cadastro'>) {
  if (!estaForaDaFaixa(pasto)) return <span className="text-[13px] leading-[18px] text-muted-foreground">—</span>;
  if (modo === 'ler') {
    return texto === '' ? (
      <span className="text-[13px] leading-[18px] text-muted-foreground">sem recomendação</span>
    ) : (
      <p className="text-[13px] leading-[18px] text-foreground">{texto}</p>
    );
  }
  return (
    <textarea
      aria-label={`Recomendação para o ${pasto.nome}`}
      value={texto}
      rows={2}
      onChange={(evento) => {
        aoEscrever(pasto.pastoId, evento.target.value);
      }}
      placeholder="O que fazer neste pasto"
      className="block w-full resize-y border border-input bg-card px-2.5 py-1.5 font-body text-[13px] leading-[18px] text-foreground placeholder:text-muted-foreground focus:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    />
  );
}

export function LinhaDoPasto({ pasto, cadastro, epoca, modo, texto, aoEscrever }: PropsDaLinhaDoPasto) {
  const celulas = celulasDaLotacao(pasto, cadastro?.vedadoAte);
  const area = pasto.situacao === 'calculada' ? decimal(pasto.lotacao.areaEfetiva, 1) : '—';
  return (
    <tr className="border-t border-border">
      <th scope="row" className={`${CELULA} pl-4 text-left font-normal`}>
        <span className="block text-sm leading-5 font-semibold text-foreground">{pasto.nome}</span>
        <span className="block text-xs leading-4 text-muted-foreground tabular-nums">
          {subtituloDoPasto(pasto, cadastro)}
        </span>
      </th>
      <td className={`${CELULA} text-right text-sm leading-5 text-foreground tabular-nums`}>{area}</td>
      <td className={CELULA}>
        <SuporteDaColuna pasto={pasto} coluna="aguas" epoca={epoca} />
      </td>
      <td className={CELULA}>
        <SuporteDaColuna pasto={pasto} coluna="seca" epoca={epoca} />
      </td>
      <td className={CELULA}>{celulas.carga}</td>
      <td className={CELULA}>{celulas.faixa}</td>
      <td className={`${CELULA} text-right`}>{celulas.saldo}</td>
      <td className={`${CELULA} pr-4`}>
        <Recomendacao pasto={pasto} modo={modo} texto={texto} aoEscrever={aoEscrever} />
      </td>
    </tr>
  );
}
