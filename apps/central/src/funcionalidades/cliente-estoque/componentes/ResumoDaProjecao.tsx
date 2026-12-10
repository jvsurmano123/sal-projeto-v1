import type { DadosDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';
import { milReais, diaEMes } from './formatacao.ts';
import { desembolsoTotal, proximaCompra } from './totaisDaProjecao.ts';

const COR = { ok: 'text-status-ok', warning: 'text-status-warning', danger: 'text-status-danger' } as const;

function Destaque(props: { readonly rotulo: string; readonly valor: string; readonly classe: string }) {
  return (
    <div className="flex flex-col items-end">
      <span className="text-xs leading-4 text-muted-foreground">{props.rotulo}</span>
      <span className={`text-2xl leading-[30px] font-semibold tabular-nums ${props.classe}`}>{props.valor}</span>
    </div>
  );
}

export function ResumoDaProjecao({ conteudo }: { readonly conteudo: DadosDaProjecaoDaTelaDeEstoque }) {
  const compra = proximaCompra(conteudo);
  const primeiro = conteudo.meses[0] ?? '';
  const ultimo = conteudo.meses[conteudo.meses.length - 1] ?? '';
  const total = desembolsoTotal(conteudo);
  return (
    <div className="flex gap-6">
      {conteudo.podeVerReais === 'sim' ? (
        <Destaque
          rotulo={`Desembolso ${primeiro}–${ultimo}`}
          valor={total === null ? 'sem preço' : `R$ ${milReais(total)}`}
          classe={total === null ? 'text-muted-foreground' : 'text-foreground'}
        />
      ) : null}
      {compra === undefined ? null : (
        <Destaque rotulo="Próxima compra" valor={`até ${diaEMes(compra.dataIso)}`} classe={COR[compra.situacao]} />
      )}
    </div>
  );
}
