import type { DocumentoDoFechamentoDaTelaDeNutricao, VersaoDoDocumentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import { Dialogo } from '../../../cliente/index.ts';

export const prancheta = 'T-294' as const;

const CLASSE_DO_SELO = {
  rascunho: 'bg-secondary text-foreground',
  publicada: 'bg-status-ok-soft text-status-ok',
  entregue: 'bg-status-info-soft text-status-info',
} as const;

function Versao(props: { readonly versao: VersaoDoDocumentoDaTelaDeNutricao; readonly aoEmitir: () => void }) {
  const { versao } = props;
  return (
    <li className="flex flex-col gap-1 border-t border-border py-3 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm leading-5 font-semibold">{versao.titulo}</p>
        <span
          className={cn('rounded-[3px] px-2 py-0.5 text-xs leading-4 font-semibold', CLASSE_DO_SELO[versao.estado])}
        >
          {versao.selo}
        </span>
      </div>
      <p className="text-[13px] leading-[18px] text-muted-foreground">{versao.detalhe}</p>
      {versao.visualizacoes.map((visto) => (
        <p key={visto} className="text-[13px] leading-[18px] text-muted-foreground">
          {visto}
        </p>
      ))}
      {versao.mudouAposEntrega === null ? null : (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-status-warning-soft p-2 text-[13px] leading-[18px]">
          <p>
            <strong className="text-status-warning">Mudou após a entrega:</strong> {versao.mudouAposEntrega}
          </p>
          <Botao variante="texto" onClick={props.aoEmitir}>
            Emitir revisão
          </Botao>
        </div>
      )}
    </li>
  );
}

export function DialogoHistorico(props: {
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
  readonly aoFechar: () => void;
  readonly aoEmitirRevisao: () => void;
}) {
  return (
    <Dialogo
      forma="gaveta"
      sobretitulo="T-294 · Histórico de versões e visualizações"
      titulo={props.documento.nome}
      aoFechar={props.aoFechar}
    >
      <ul aria-label="Versões do documento">
        {props.documento.versoes.map((versao) => (
          <Versao key={versao.versao} versao={versao} aoEmitir={props.aoEmitirRevisao} />
        ))}
      </ul>
    </Dialogo>
  );
}
