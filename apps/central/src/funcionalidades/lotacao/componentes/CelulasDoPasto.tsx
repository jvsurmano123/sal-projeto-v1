import type { LotacaoDoPastoConsultada } from '@central/aplicacao';
import { paraUaPorHectare, type KgPvPorHa, type OrigemDoPeso } from '@central/dominio';
import type { ReactNode } from 'react';
import { comOrigem, comSinal, dataDoDia, decimal, inteiro, percentual } from '../exibicao.ts';
import { palavraDaFaixa, SeloDaFaixa } from './SeloDaFaixa.tsx';

const COR_DO_SALDO = {
  verde: 'text-status-ok',
  amarelo: 'text-status-warning',
  vermelho: 'text-status-danger',
} as const;

export function Numero({
  principal,
  detalhe,
  forte = 'sim',
}: {
  readonly principal: string;
  readonly detalhe: string;
  readonly forte?: 'sim' | 'nao';
}) {
  const vazio = principal === '—';
  return (
    <div className="flex flex-col items-end">
      <span
        className={`text-sm leading-5 whitespace-pre tabular-nums ${vazio ? 'text-muted-foreground' : 'text-foreground'} ${forte === 'sim' && !vazio ? 'font-semibold' : ''}`}
      >
        {principal}
      </span>
      <span className="text-xs leading-4 whitespace-pre text-muted-foreground tabular-nums">{detalhe}</span>
    </div>
  );
}

export function NumeroDoSuporte({ suporte, forte }: { readonly suporte: KgPvPorHa; readonly forte: 'sim' | 'nao' }) {
  return <Numero principal={inteiro(suporte)} detalhe={decimal(paraUaPorHectare(suporte))} forte={forte} />;
}

export function NumeroDaCarga({ kgPvPorHa, origem }: { readonly kgPvPorHa: KgPvPorHa; readonly origem: OrigemDoPeso }) {
  return (
    <Numero
      principal={comOrigem(inteiro(kgPvPorHa), origem)}
      detalhe={comOrigem(decimal(paraUaPorHectare(kgPvPorHa)), origem)}
    />
  );
}

export type CelulasDaLotacao = { readonly carga: ReactNode; readonly faixa: ReactNode; readonly saldo: ReactNode };

const SEM_SALDO = <span className="text-sm leading-5 text-muted-foreground">—</span>;

export function celulasDaLotacao(pasto: LotacaoDoPastoConsultada, vedadoAte?: string): CelulasDaLotacao {
  if (pasto.situacao === 'sem_parametros') {
    return {
      carga: <Numero principal="—" detalhe="sem parâmetros" />,
      faixa: <SeloDaFaixa estado="a_revisar" texto="A revisar" />,
      saldo: SEM_SALDO,
    };
  }
  const { lotacao } = pasto;
  switch (lotacao.situacao) {
    case 'vedado':
      return {
        carga: <Numero principal="—" detalhe="vedado" />,
        faixa: (
          <SeloDaFaixa
            estado="vedado"
            texto={vedadoAte === undefined ? 'Vedado' : `Vedado até ${dataDoDia(vedadoAte)}`}
          />
        ),
        saldo: SEM_SALDO,
      };
    case 'vazio':
      return { carga: <Numero principal="—" detalhe="sem lote" />, faixa: null, saldo: SEM_SALDO };
    case 'ocupado': {
      const { faixa } = lotacao.classificacao;
      const relacao = lotacao.relacao.situacao === 'calculada' ? percentual(lotacao.relacao.valor) : 'sem suporte';
      const { origem } = lotacao.carga;
      return {
        carga: <NumeroDaCarga kgPvPorHa={lotacao.carga.kgPvPorHa} origem={origem} />,
        faixa: (
          <SeloDaFaixa
            estado={faixa}
            texto={comOrigem(`${palavraDaFaixa(faixa)} · ${relacao}`, origem)}
            origem={origem}
          />
        ),
        saldo: (
          <span className={`text-sm leading-5 font-semibold whitespace-pre tabular-nums ${COR_DO_SALDO[faixa]}`}>
            {comOrigem(comSinal(lotacao.saldoEmCabecas.cabecas), lotacao.saldoEmCabecas.origem)}
          </span>
        ),
      };
    }
  }
}
