import { useId, type ReactNode } from 'react';

import { Botao } from './Botao';

export const noPaper = '05 · Cliente · Visão, Rebanho e Nutrição/T-290 · Barra do documento (PAN)' as const;

export type AcaoEmAndamento = 'nenhuma' | 'salvando' | 'publicando';

type PropsDaBarraDoDocumento = {
  documento: string;
  alteracoes: number;
  versaoBase: number | null;
  detalheDaBase?: string;
  editando?: string;
  acaoEmAndamento?: AcaoEmAndamento;
  motivoParaNaoPublicar?: string | undefined;
  acoes?: ReactNode;
  aoSalvar: () => void;
  aoPublicar: () => void;
};

function textoDasAlteracoes(alteracoes: number) {
  if (alteracoes === 0) return 'sem alterações';
  if (alteracoes === 1) return '1 alteração';
  return `${alteracoes.toLocaleString('pt-BR')} alterações`;
}

function textoDoRascunho(versaoBase: number | null, alteracoes: number) {
  if (versaoBase === null) return 'Rascunho novo';
  return `Rascunho · ${textoDasAlteracoes(alteracoes)}`;
}

function textoDaBase(versaoBase: number | null, detalheDaBase: string | undefined) {
  const base = versaoBase === null ? 'nenhuma versão publicada' : `baseado na v${String(versaoBase)}`;
  if (!detalheDaBase) return base;
  return `${base} · ${detalheDaBase}`;
}

type PropsDoBotaoDaBarra = {
  acao: Exclude<AcaoEmAndamento, 'nenhuma'>;
  acaoEmAndamento: AcaoEmAndamento;
  variante: 'primario' | 'secundario';
  rotulo: string;
  rotuloCarregando: string;
  bloqueio?: { id: string; motivo: string | undefined };
  aoClicar: () => void;
};

function BotaoDaBarra({
  acao,
  acaoEmAndamento,
  variante,
  rotulo,
  rotuloCarregando,
  bloqueio,
  aoClicar,
}: PropsDoBotaoDaBarra) {
  const bloqueado = Boolean(bloqueio?.motivo);
  const outraEmAndamento = acaoEmAndamento !== 'nenhuma' && acaoEmAndamento !== acao;
  return (
    <Botao
      variante={variante}
      carregando={acaoEmAndamento === acao}
      textoCarregando={rotuloCarregando}
      disabled={outraEmAndamento || bloqueado}
      aria-describedby={bloqueado ? bloqueio?.id : undefined}
      onClick={aoClicar}
      className="px-3.5"
    >
      {rotulo}
    </Botao>
  );
}

function Texto({ children, className }: { children: ReactNode; className: string }) {
  return <span className={`font-body text-[13px] leading-4 whitespace-pre ${className}`}>{children}</span>;
}

export function BarraDoDocumento({
  documento,
  alteracoes,
  versaoBase,
  detalheDaBase,
  editando,
  acaoEmAndamento = 'nenhuma',
  motivoParaNaoPublicar,
  acoes,
  aoSalvar,
  aoPublicar,
}: PropsDaBarraDoDocumento) {
  const idDoMotivo = useId();
  return (
    <div
      role="region"
      aria-label={`Documento ${documento}`}
      aria-busy={acaoEmAndamento !== 'nenhuma'}
      className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-background px-12 py-2"
    >
      <span className="font-body text-sm leading-[18px] font-semibold whitespace-pre text-foreground">{documento}</span>
      <span className="rounded-[3px] bg-status-warning-soft px-2 py-0.5 font-body text-xs leading-4 font-semibold whitespace-nowrap text-status-warning">
        {textoDoRascunho(versaoBase, alteracoes)}
      </span>
      <Texto className="text-muted-foreground">{textoDaBase(versaoBase, detalheDaBase)}</Texto>
      {editando ? <Texto className="text-foreground">Editando: {editando}</Texto> : null}
      <span className="grow" />
      {motivoParaNaoPublicar ? (
        <Texto className="text-foreground">
          <span id={idDoMotivo}>{motivoParaNaoPublicar}</span>
        </Texto>
      ) : null}
      {acoes}
      <BotaoDaBarra
        acao="salvando"
        acaoEmAndamento={acaoEmAndamento}
        variante="secundario"
        rotulo="Salvar rascunho"
        rotuloCarregando="Salvando…"
        aoClicar={aoSalvar}
      />
      <BotaoDaBarra
        acao="publicando"
        acaoEmAndamento={acaoEmAndamento}
        variante="primario"
        rotulo={`Publicar v${String((versaoBase ?? 0) + 1)}`}
        rotuloCarregando="Publicando…"
        bloqueio={{ id: idDoMotivo, motivo: motivoParaNaoPublicar }}
        aoClicar={aoPublicar}
      />
    </div>
  );
}
