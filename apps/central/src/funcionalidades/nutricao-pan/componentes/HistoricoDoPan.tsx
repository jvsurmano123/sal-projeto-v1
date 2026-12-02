import type { ResumoDoPan, VersaoNoHistorico } from '@central/aplicacao';
import { BotaoIcone, cn } from '@central/ui';
import { X } from 'lucide-react';
import { useId, useRef, type ReactNode } from 'react';
import { formatarDiaCurto } from '../textos.ts';
import { prenderFoco, useFocoQueVolta } from './focoPreso.ts';

type PropsDoHistorico = {
  readonly ano: number;
  readonly resumo: ResumoDoPan;
  readonly aoFechar: () => void;
};

type Selo = { readonly texto: string; readonly estilo: string };

function ItemDoHistorico({
  titulo,
  selo,
  apagado,
  children,
}: {
  readonly titulo: string;
  readonly selo: Selo;
  readonly apagado: 'sim' | 'nao';
  readonly children: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-1 border-t border-border px-6 py-3">
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            'font-body text-sm leading-[18px] font-semibold',
            apagado === 'sim' ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          {titulo}
        </span>
        <span className={cn('rounded-[3px] px-2 py-0.5 font-body text-xs leading-4 font-semibold', selo.estilo)}>
          {selo.texto}
        </span>
      </div>
      <p className="font-body text-[13px] leading-4 text-muted-foreground">{children}</p>
    </li>
  );
}

function VersaoPublicada({
  versao,
  seguinte,
}: {
  readonly versao: VersaoNoHistorico;
  readonly seguinte: VersaoNoHistorico | undefined;
}) {
  const numero = String(versao.numero);
  const desde = formatarDiaCurto(versao.vigenteDesde);
  if (seguinte === undefined) {
    return (
      <ItemDoHistorico
        titulo={`v${numero} · publicada ${desde} · vigente`}
        selo={{ texto: `Publicado v${numero}`, estilo: 'bg-status-ok-soft text-status-ok' }}
        apagado="nao"
      >
        Vale desde {desde}. É a versão que os celulares seguem hoje.
      </ItemDoHistorico>
    );
  }
  return (
    <ItemDoHistorico
      titulo={`v${numero} · publicada ${desde}`}
      selo={{ texto: `Publicado v${numero}`, estilo: 'bg-status-ok-soft text-status-ok' }}
      apagado="sim"
    >
      {`Valeu de ${desde} até a v${String(seguinte.numero)} (${formatarDiaCurto(seguinte.vigenteDesde)}).`}
    </ItemDoHistorico>
  );
}

export function HistoricoDoPan({ ano, resumo, aoFechar }: PropsDoHistorico) {
  const idDoTitulo = useId();
  const fechar = useRef<HTMLButtonElement>(null);
  useFocoQueVolta(fechar);
  const { historico } = resumo;
  const vigente = historico.at(-1);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-veu">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idDoTitulo}
        onKeyDown={(evento) => {
          prenderFoco(evento, aoFechar);
        }}
        className="flex h-full w-[440px] max-w-full flex-col overflow-y-auto bg-card shadow-sobreposta"
      >
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
          <div className="flex flex-col gap-1">
            <p className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
              Histórico de versões
            </p>
            <h2 id={idDoTitulo} className="font-display text-titulo-2 font-semibold text-foreground">
              {`PAN ${String(ano)}`}
            </h2>
          </div>
          <BotaoIcone ref={fechar} aria-label="Fechar o histórico" icone={X} className="size-8" onClick={aoFechar} />
        </div>
        <ul className="flex flex-col">
          {resumo.conteudo === 'rascunho' ? (
            <ItemDoHistorico
              titulo={`v${String((vigente?.numero ?? 0) + 1)} · rascunho`}
              selo={{ texto: 'Rascunho', estilo: 'bg-secondary text-foreground' }}
              apagado="nao"
            >
              {vigente === undefined
                ? 'Primeiro PAN da fazenda: ainda sem versão publicada.'
                : `Baseado na v${String(vigente.numero)}; só vale depois de publicar.`}
            </ItemDoHistorico>
          ) : null}
          {historico.toReversed().map((versao) => (
            <VersaoPublicada
              key={versao.numero}
              versao={versao}
              seguinte={historico.find(({ numero }) => numero === versao.numero + 1)}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
