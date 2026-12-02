import type { LotacaoConsultada, LotacaoDoConjunto } from '@central/aplicacao';
import type { ClassificacaoDeLotacao, FaixasDeLotacao } from '@central/dominio';
import { comOrigem, decimal, inteiro, nomeDaEpoca, percentual } from '../exibicao.ts';
import { SeloDaFaixa } from './SeloDaFaixa.tsx';

const FOLGA_DO_VERMELHO = 0.3;

const BORDA_DA_FAIXA: Record<ClassificacaoDeLotacao['faixa'], string> = {
  verde: 'border-t-status-ok',
  amarelo: 'border-t-status-warning',
  vermelho: 'border-t-status-danger',
};

const PALAVRA_DA_FAIXA: Record<ClassificacaoDeLotacao['faixa'], string> = {
  verde: 'Dentro do suporte',
  amarelo: 'Atenção',
  vermelho: 'Acima do suporte',
};

export function relacaoDoConjunto(fazenda: LotacaoDoConjunto): string {
  return fazenda.relacao.situacao === 'calculada'
    ? comOrigem(percentual(fazenda.relacao.valor, 1), fazenda.carga.origem)
    : 'sem suporte';
}

function Regua({ faixas, relacao }: { readonly faixas: FaixasDeLotacao; readonly relacao: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div aria-hidden="true" className="flex h-2 shrink-0">
        <span className="basis-0 bg-status-ok" style={{ flexGrow: faixas.limiteDoVerde }} />
        <span
          className="basis-0 bg-status-warning"
          style={{ flexGrow: faixas.limiteDoAmarelo - faixas.limiteDoVerde }}
        />
        <span className="basis-0 bg-status-danger" style={{ flexGrow: FOLGA_DO_VERMELHO }} />
      </div>
      <div className="flex justify-between gap-2 text-xs leading-4 tabular-nums">
        <span className="text-muted-foreground">
          {`verde até ${percentual(faixas.limiteDoVerde)} · amarelo até ${percentual(faixas.limiteDoAmarelo)} · vermelho acima`}
        </span>
        <span className="shrink-0 font-semibold whitespace-pre text-foreground">{`▲ ${relacao}`}</span>
      </div>
    </div>
  );
}

export function CartaoDaRelacao({ lotacao }: { readonly lotacao: LotacaoConsultada }) {
  const epoca = nomeDaEpoca(lotacao.referencia.epoca);
  const rotulo = `Fazenda · carga ÷ suporte ${lotacao.referencia.epoca === 'aguas' ? 'nas' : 'na'} ${epoca}`;
  if (!lotacao.fazenda.ok) {
    return (
      <section
        aria-label={rotulo}
        className="flex grow-[1.3] basis-0 flex-col gap-2.5 border border-border bg-card px-6 py-5"
      >
        <p className="text-rotulo font-medium text-muted-foreground">{rotulo}</p>
        <p className="text-sm leading-5 text-foreground">Nenhum pasto em uso: todos estão vedados ou a revisar.</p>
      </section>
    );
  }
  const fazenda = lotacao.fazenda.valor;
  const { faixa } = fazenda.classificacao;
  const relacao = relacaoDoConjunto(fazenda);
  const origem = fazenda.carga.origem;
  return (
    <section
      aria-label={rotulo}
      className={`flex grow-[1.3] basis-0 flex-col gap-2.5 border border-t-3 border-border bg-card px-6 py-5 ${BORDA_DA_FAIXA[faixa]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-rotulo font-medium text-muted-foreground">{rotulo}</p>
        <SeloDaFaixa estado={faixa} texto={PALAVRA_DA_FAIXA[faixa]} />
      </div>
      <div className="flex flex-wrap items-baseline gap-2.5">
        <p className="text-[40px] leading-[44px] font-semibold whitespace-pre text-foreground tabular-nums">
          {relacao}
        </p>
        <p className="text-sm leading-[18px] text-muted-foreground tabular-nums">
          {`${inteiro(fazenda.carga.kgPvPorHa)} de ${inteiro(fazenda.suporte)} kg PV/ha · ${decimal(fazenda.emUaPorHectare.carga)} de ${decimal(fazenda.emUaPorHectare.suporte)} UA/ha`}
        </p>
      </div>
      <Regua faixas={lotacao.parametros.faixas} relacao={relacao} />
      {origem === 'estimado' ? (
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          ≈ porque há lote sem pesagem (peso de referência da categoria).
        </p>
      ) : null}
    </section>
  );
}
