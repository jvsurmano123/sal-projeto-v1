import { PALAVRA_DA_ACAO_NO_RELATORIO } from '@central/dominio';
import { Botao, SeloDeStatus, type EstadoDoSelo } from '@central/ui';
import { FileText } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type {
  AcaoCombinada,
  RelatorioNoInicio,
  SituacaoDaAcaoCombinada,
  UltimaVisitaDaFazenda,
} from '../tiposDaUltimaVisita.ts';
import { CartaoDeSecao } from './CartaoDeSecao.tsx';
import { salvarPdf } from './salvarPdf.ts';

const TITULO = 'Última visita';

const ESTADO_DA_ACAO: Readonly<Record<SituacaoDaAcaoCombinada, EstadoDoSelo>> = {
  cumprida: 'ok',
  feita_a_conferir: 'warning',
  aberta: 'info',
  vencida: 'danger',
  cancelada: 'offline',
};

const PALAVRA_DA_ACAO: Readonly<Record<SituacaoDaAcaoCombinada, string>> = {
  ...PALAVRA_DA_ACAO_NO_RELATORIO,
  cancelada: 'Cancelada',
};

function LinhaDaAcao({ acao }: { readonly acao: AcaoCombinada }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border py-3">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[15px] leading-[22px] font-medium break-words">{acao.titulo}</span>
        <span className="text-[13px] leading-[18px] text-muted-foreground">
          {acao.responsavel} · até {acao.prazo}
        </span>
      </span>
      {acao.situacao === null ? null : (
        <SeloDeStatus estado={ESTADO_DA_ACAO[acao.situacao]} palavra={PALAVRA_DA_ACAO[acao.situacao]} />
      )}
    </li>
  );
}

function CorpoDoRelatorio({ relatorio }: { readonly relatorio: RelatorioNoInicio | null }) {
  if (relatorio === null) return <p className="text-base leading-6">O resumo desta visita está no PDF.</p>;
  return (
    <>
      <p className="max-w-prose text-base leading-6 break-words whitespace-pre-line">{relatorio.resumo}</p>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm leading-5 font-semibold">O que combinamos</h3>
        {relatorio.combinamos.length === 0 ? (
          <p className="text-sm leading-5 text-muted-foreground">Nenhuma ação combinada nesta visita.</p>
        ) : (
          <ul aria-label="O que combinamos" className="flex flex-col border-b border-border">
            {relatorio.combinamos.map((acao) => (
              <LinhaDaAcao key={acao.id} acao={acao} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function LerRelatorio({ visita }: { readonly visita: UltimaVisitaDaFazenda }) {
  const { baixarEntrega, exemplos } = useCasosDeUso();
  const [situacao, setSituacao] = useState<'parado' | 'baixando' | 'falhou'>('parado');
  const ler = async () => {
    setSituacao('baixando');
    const baixado = await baixarEntrega(visita.arquivo);
    setSituacao(baixado.ok ? 'parado' : 'falhou');
    if (!baixado.ok) return;
    salvarPdf(baixado.valor, `Relatório da visita v${String(visita.versao)}.pdf`);
    void exemplos.fazenda.marcarEntregaLida(visita.entregaId);
  };
  return (
    <div className="flex flex-col items-start gap-2">
      <Botao
        className="min-h-11"
        carregando={situacao === 'baixando'}
        textoCarregando="Abrindo o relatório…"
        onClick={() => {
          void ler();
        }}
      >
        <FileText aria-hidden="true" className="size-4" />
        Ler relatório
      </Botao>
      {situacao === 'falhou' ? (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
          Não deu para baixar o PDF. Tente de novo.
        </p>
      ) : null}
    </div>
  );
}

export function CartaoDaUltimaVisita({ visita }: { readonly visita: UltimaVisitaDaFazenda | null }) {
  if (visita === null) {
    return (
      <CartaoDeSecao titulo={TITULO}>
        <p className="text-sm leading-5">O relatório aparece aqui depois da próxima visita.</p>
      </CartaoDeSecao>
    );
  }
  return (
    <CartaoDeSecao titulo={`${TITULO} · ${visita.quando} · ${visita.consultor}`}>
      <CorpoDoRelatorio relatorio={visita.relatorio} />
      <LerRelatorio visita={visita} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">{visita.entregue}</p>
    </CartaoDeSecao>
  );
}
