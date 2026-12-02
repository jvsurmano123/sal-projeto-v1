import type { LotacaoConsultada } from '@central/aplicacao';
import { comOrigem, comSinal, decimal, plural } from '../exibicao.ts';
import { relacaoDoConjunto } from './CartaoDaRelacao.tsx';
import { Numero, NumeroDaCarga, NumeroDoSuporte } from './CelulasDoPasto.tsx';
import { palavraDaFaixa } from './SeloDaFaixa.tsx';

const CELULA = 'px-1.5 py-3 align-middle';

function foraDaConta(lotacao: LotacaoConsultada): string {
  const vedados = lotacao.pastos.filter(
    (pasto) => pasto.situacao === 'calculada' && pasto.lotacao.situacao === 'vedado',
  ).length;
  const partes = [
    vedados > 0 ? `${plural(vedados, 'vedado', 'vedados')} fora da conta` : '',
    lotacao.pastosSemParametros > 0 ? plural(lotacao.pastosSemParametros, 'a revisar', 'a revisar') : '',
  ].filter((parte) => parte !== '');
  return partes.length === 0 ? 'todos na conta' : partes.join(' · ');
}

function CelulasDoTotal({ lotacao }: { readonly lotacao: LotacaoConsultada }) {
  if (!lotacao.fazenda.ok) {
    return (
      <td colSpan={6} className={`${CELULA} text-[13px] leading-5 text-muted-foreground`}>
        Sem pasto em uso para somar a fazenda.
      </td>
    );
  }
  const fazenda = lotacao.fazenda.valor;
  const { epoca } = lotacao.referencia;
  const saldo = fazenda.saldoEmCabecas;
  return (
    <>
      <td className={`${CELULA} text-right text-sm leading-5 font-semibold text-foreground tabular-nums`}>
        {decimal(fazenda.areaEfetivaEmUso, 1)}
      </td>
      <td className={CELULA}>
        <NumeroDoSuporte suporte={fazenda.suporteNasEpocas.nasAguas} forte={epoca === 'aguas' ? 'sim' : 'nao'} />
      </td>
      <td className={CELULA}>
        <NumeroDoSuporte suporte={fazenda.suporteNasEpocas.naSeca} forte={epoca === 'seca' ? 'sim' : 'nao'} />
      </td>
      <td className={CELULA}>
        <NumeroDaCarga kgPvPorHa={fazenda.carga.kgPvPorHa} origem={fazenda.carga.origem} />
      </td>
      <td className={`${CELULA} text-sm leading-5 font-semibold whitespace-pre text-foreground tabular-nums`}>
        {`${relacaoDoConjunto(fazenda)} · ${palavraDaFaixa(fazenda.classificacao.faixa)}`}
      </td>
      <td
        className={`${CELULA} text-right text-sm leading-5 font-semibold whitespace-pre text-foreground tabular-nums`}
      >
        {saldo.situacao === 'calculado' ? (
          comOrigem(comSinal(saldo.cabecas), saldo.origem)
        ) : (
          <Numero principal="—" detalhe="sem gado" />
        )}
      </td>
    </>
  );
}

export function LinhaDaFazenda({
  lotacao,
  visiveis,
}: {
  readonly lotacao: LotacaoConsultada;
  readonly visiveis: number;
}) {
  return (
    <tfoot>
      <tr className="border-t-2 border-foreground">
        <th scope="row" className={`${CELULA} pl-4 text-left font-normal`}>
          <span className="block text-sm leading-5 font-semibold text-foreground">
            {`Fazenda · ${plural(lotacao.pastos.length, 'pasto', 'pastos')}`}
          </span>
          <span className="block text-xs leading-4 text-muted-foreground">{foraDaConta(lotacao)}</span>
        </th>
        <CelulasDoTotal lotacao={lotacao} />
        <td className={`${CELULA} pr-4 text-[13px] leading-5 text-muted-foreground tabular-nums`}>
          {`Mostrando ${String(visiveis)} de ${String(lotacao.pastos.length)}`}
        </td>
      </tr>
    </tfoot>
  );
}
