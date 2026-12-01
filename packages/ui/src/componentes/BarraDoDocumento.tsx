import { LoaderCircle } from 'lucide-react';
import { useId, type ReactNode } from 'react';

export const noPaper = '05 · Cliente · Visão, Rebanho e Nutrição/T-290 · Barra do documento (PAN)' as const;

export type AcaoEmAndamento = 'nenhuma' | 'salvando' | 'publicando';

type PropsDaBarraDoDocumento = {
  documento: string;
  alteracoes: number;
  versaoBase: number;
  detalheDaBase?: string;
  editando?: string;
  acaoEmAndamento?: AcaoEmAndamento;
  motivoParaNaoPublicar?: string;
  aoSalvar: () => void;
  aoPublicar: () => void;
};

const BOTAO =
  'inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 px-3.5 font-body text-sm leading-[18px] font-medium whitespace-pre transition-colors duration-150 disabled:cursor-not-allowed';

const BOTAO_SECUNDARIO = `${BOTAO} border border-input bg-card text-foreground enabled:hover:border-foreground enabled:hover:bg-secondary`;

const BOTAO_PRIMARIO = `${BOTAO} bg-primary text-primary-foreground enabled:hover:bg-success`;

function opacidadeDesabilitado(acaoDoBotao: AcaoEmAndamento, acaoEmAndamento: AcaoEmAndamento) {
  return acaoDoBotao === acaoEmAndamento ? 'disabled:opacity-85' : 'disabled:opacity-50';
}

function textoDasAlteracoes(alteracoes: number) {
  if (alteracoes === 0) return 'sem alterações';
  if (alteracoes === 1) return '1 alteração';
  return `${alteracoes.toLocaleString('pt-BR')} alterações`;
}

function textoDaBase(versaoBase: number, detalheDaBase: string | undefined) {
  if (!detalheDaBase) return `baseado na v${String(versaoBase)}`;
  return `baseado na v${String(versaoBase)} · ${detalheDaBase}`;
}

type PropsDoBotaoDaBarra = {
  acao: Exclude<AcaoEmAndamento, 'nenhuma'>;
  acaoEmAndamento: AcaoEmAndamento;
  classes: string;
  rotulo: string;
  rotuloCarregando: string;
  bloqueio?: { id: string; motivo: string | undefined };
  aoClicar: () => void;
};

function BotaoDaBarra({
  acao,
  acaoEmAndamento,
  classes,
  rotulo,
  rotuloCarregando,
  bloqueio,
  aoClicar,
}: PropsDoBotaoDaBarra) {
  const bloqueado = Boolean(bloqueio?.motivo);
  return (
    <button
      type="button"
      disabled={acaoEmAndamento !== 'nenhuma' || bloqueado}
      aria-describedby={bloqueado ? bloqueio?.id : undefined}
      onClick={aoClicar}
      className={`${classes} ${opacidadeDesabilitado(acao, acaoEmAndamento)}`}
    >
      {acao === acaoEmAndamento ? (
        <>
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          {rotuloCarregando}
        </>
      ) : (
        rotulo
      )}
    </button>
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
  aoSalvar,
  aoPublicar,
}: PropsDaBarraDoDocumento) {
  const idDoMotivo = useId();
  return (
    <div
      role="region"
      aria-label={`Documento ${documento}`}
      aria-busy={acaoEmAndamento !== 'nenhuma'}
      className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-secondary px-12 py-2"
    >
      <span className="font-body text-sm leading-[18px] font-semibold whitespace-pre text-foreground">{documento}</span>
      <span className="rounded-[3px] bg-status-warning-soft px-2 py-0.5 font-body text-xs leading-4 font-semibold whitespace-nowrap text-status-warning">
        Rascunho · {textoDasAlteracoes(alteracoes)}
      </span>
      <Texto className="text-muted-foreground">{textoDaBase(versaoBase, detalheDaBase)}</Texto>
      {editando ? <Texto className="text-foreground">Editando: {editando}</Texto> : null}
      <span className="grow" />
      {motivoParaNaoPublicar ? (
        <Texto className="text-foreground">
          <span id={idDoMotivo}>{motivoParaNaoPublicar}</span>
        </Texto>
      ) : null}
      <BotaoDaBarra
        acao="salvando"
        acaoEmAndamento={acaoEmAndamento}
        classes={BOTAO_SECUNDARIO}
        rotulo="Salvar rascunho"
        rotuloCarregando="Salvando…"
        aoClicar={aoSalvar}
      />
      <BotaoDaBarra
        acao="publicando"
        acaoEmAndamento={acaoEmAndamento}
        classes={BOTAO_PRIMARIO}
        rotulo={`Publicar v${String(versaoBase + 1)}`}
        rotuloCarregando="Publicando…"
        bloqueio={{ id: idDoMotivo, motivo: motivoParaNaoPublicar }}
        aoClicar={aoPublicar}
      />
    </div>
  );
}
