import { Botao } from '@central/ui';
import { textoDoDia } from '../../comum';
import type { AvisoDaPublicacao } from '../dados/usePublicacaoDaTabela.ts';

export function BarraDaTabelaPublicada(props: {
  readonly versao: number;
  readonly publicadaEm: string | null;
  readonly acao: 'nenhuma' | 'publicando';
  readonly aviso: AvisoDaPublicacao | null;
  readonly aoPublicar: () => void;
}) {
  const dia = props.publicadaEm === null ? 'sem versão publicada' : `publicada em ${textoDoDia(props.publicadaEm)}`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border border-border bg-card px-4 py-3 text-sm">
        <span className="rounded-[3px] bg-status-ok-soft px-2 py-0.5 text-xs font-semibold text-status-ok">
          Publicado v{props.versao}
        </span>
        <span className="text-muted-foreground">{dia}</span>
        <span className="grow" />
        <Botao variante="secundario" disabled={props.acao !== 'nenhuma'} onClick={props.aoPublicar}>
          {props.acao === 'publicando' ? 'Publicando…' : `Publicar v${String(props.versao + 1)}`}
        </Botao>
      </div>
      {props.aviso === null ? null : (
        <p
          role="status"
          className={`text-[13px] leading-5 ${props.aviso.tipo === 'falhou' ? 'text-destructive' : 'text-status-ok'}`}
        >
          {props.aviso.texto}
        </p>
      )}
    </div>
  );
}
