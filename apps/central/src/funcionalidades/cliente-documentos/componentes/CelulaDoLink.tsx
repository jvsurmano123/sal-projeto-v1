import type { EntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Ban, TriangleAlert } from 'lucide-react';
import type { AcaoDoLink } from '../../entrega/index.ts';

export type AcoesDoLink = {
  readonly compartilha: boolean;
  readonly emAndamento: { readonly entregaId: string; readonly acao: AcaoDoLink } | null;
  readonly aoGerar: (linha: EntregaDaTelaDeDocumentos) => void;
  readonly aoRenovar: (linha: EntregaDaTelaDeDocumentos, linkId: string) => void;
  readonly aoRevogar: (linha: EntregaDaTelaDeDocumentos, linkId: string) => void;
};

function BotaoDoLink(props: {
  readonly linha: EntregaDaTelaDeDocumentos;
  readonly acao: AcaoDoLink;
  readonly acoes: AcoesDoLink;
  readonly rotulo: string;
  readonly aoClicar: () => void;
}) {
  const andamento = props.acoes.emAndamento;
  const ocupado = andamento !== null && andamento.entregaId === props.linha.id;
  return (
    <Botao
      variante="texto"
      aria-label={`${props.rotulo}: ${props.linha.nome}`}
      disabled={ocupado}
      onClick={props.aoClicar}
    >
      {ocupado && andamento.acao === props.acao ? `${props.rotulo}…` : props.rotulo}
    </Botao>
  );
}

function Gerar(props: { readonly linha: EntregaDaTelaDeDocumentos; readonly acoes: AcoesDoLink }) {
  if (!props.acoes.compartilha) return null;
  return (
    <BotaoDoLink
      {...props}
      acao="gerar"
      rotulo="Gerar link"
      aoClicar={() => {
        props.acoes.aoGerar(props.linha);
      }}
    />
  );
}

function Manter(props: {
  readonly linha: EntregaDaTelaDeDocumentos;
  readonly acoes: AcoesDoLink;
  readonly linkId: string;
}) {
  const { linha, acoes, linkId } = props;
  if (!acoes.compartilha) return null;
  return (
    <>
      <BotaoDoLink
        linha={linha}
        acoes={acoes}
        acao="renovar"
        rotulo="Renovar"
        aoClicar={() => {
          acoes.aoRenovar(linha, linkId);
        }}
      />
      <BotaoDoLink
        linha={linha}
        acoes={acoes}
        acao="revogar"
        rotulo="Revogar"
        aoClicar={() => {
          acoes.aoRevogar(linha, linkId);
        }}
      />
    </>
  );
}

export function CelulaDoLink(props: { readonly linha: EntregaDaTelaDeDocumentos; readonly acoes: AcoesDoLink }) {
  const { link } = props.linha;
  switch (link.situacao) {
    case 'sem_link':
      return props.acoes.compartilha ? <Gerar {...props} /> : <span className="text-muted-foreground">Sem link</span>;
    case 'ativo':
      return (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-foreground tabular-nums">{`Vence ${link.venceEm}`}</span>
          <Manter {...props} linkId={link.linkId} />
        </span>
      );
    case 'vencido':
      return (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-1 text-status-warning tabular-nums">
            <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
            {`Vencido em ${link.venceuEm}`}
          </span>
          <Manter {...props} linkId={link.linkId} />
        </span>
      );
    case 'revogado':
      return (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-1 text-muted-foreground">
            <Ban aria-hidden="true" className="size-3.5 shrink-0" />
            Revogado
          </span>
          <Gerar {...props} />
        </span>
      );
  }
}

export function TextoDasAberturas({ linha }: { readonly linha: EntregaDaTelaDeDocumentos }) {
  const { quantidade, ultima } = linha.aberturas;
  if (quantidade === 0) {
    return (
      <span className="flex items-center gap-1 text-status-warning">
        <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
        Ainda não aberta
      </span>
    );
  }
  const vezes = quantidade === 1 ? 'Aberta 1 vez' : `Aberta ${String(quantidade)} vezes`;
  return <span className="tabular-nums">{ultima === null ? vezes : `${vezes} · última ${ultima}`}</span>;
}
