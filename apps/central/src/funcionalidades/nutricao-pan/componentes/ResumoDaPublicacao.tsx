import type { ResumoDoPan } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { formatarReaisPorKg } from '../textos.ts';
import { linhaDoCusto, linhaDoCustoPorCabeca, linhaDoSuplemento } from './linhasDoResumo.tsx';

type PropsDoResumo = {
  readonly ano: number;
  readonly resumo: ResumoDoPan;
  readonly nomeDoSuplemento: (id: string) => string;
  readonly publicando: 'sim' | 'nao';
  readonly erro: string | undefined;
  readonly aoVoltar: () => void;
  readonly aoPublicar: () => void;
};

const COLUNAS = ['w-[130px]', 'w-[110px]', 'w-[110px]', 'w-[100px]', 'w-[100px]', 'w-[110px]', 'w-[100px]'];
const CELULA = 'shrink-0 font-body text-[13px] leading-[18px] tabular-nums';

type DestaqueDaLinha = 'cabecalho' | 'total' | 'comum';

const ESTILO_DA_LINHA: Record<DestaqueDaLinha, string> = {
  cabecalho: 'h-9 bg-secondary',
  total: 'min-h-11 border-t-2 border-foreground py-2',
  comum: 'min-h-10 border-t border-border py-1.5',
};

function papelDaCelula(destaque: DestaqueDaLinha, indice: number) {
  if (destaque === 'cabecalho') return 'columnheader';
  return indice === 0 ? 'rowheader' : 'cell';
}

function Linha({
  celulas,
  destaque,
}: {
  readonly celulas: ReadonlyArray<ReactNode>;
  readonly destaque: DestaqueDaLinha;
}) {
  return (
    <div role="row" className={cn('flex items-center px-3', ESTILO_DA_LINHA[destaque])}>
      {celulas.map((celula, indice) => (
        <span
          key={`coluna-${String(indice)}`}
          role={papelDaCelula(destaque, indice)}
          className={cn(
            CELULA,
            COLUNAS[indice],
            indice === 0 ? 'font-medium' : 'text-right',
            destaque === 'cabecalho' ? 'text-xs leading-4 font-semibold text-muted-foreground' : 'text-foreground',
          )}
        >
          {celula}
        </span>
      ))}
    </div>
  );
}

function prenderFoco(evento: KeyboardEvent<HTMLDivElement>, aoFechar: () => void) {
  if (evento.key === 'Escape') {
    aoFechar();
    return;
  }
  if (evento.key !== 'Tab') return;
  const focaveis = [...evento.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled])')];
  const primeiro = focaveis[0];
  const ultimo = focaveis.at(-1);
  if (evento.shiftKey && document.activeElement === primeiro) {
    evento.preventDefault();
    ultimo?.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault();
    primeiro?.focus();
  }
}

function CabecalhoDoResumo({
  idDoTitulo,
  ano,
  resumo,
}: {
  readonly idDoTitulo: string;
  readonly ano: number;
  readonly resumo: ResumoDoPan;
}) {
  const anterior = resumo.versaoPublicada;
  return (
    <div className="flex flex-col gap-3 px-6 pt-6 pb-4">
      <p className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Publicar
      </p>
      <h2 id={idDoTitulo} className="font-display text-titulo-2 font-semibold text-foreground">
        {`Publicar o PAN ${String(ano)} · v${String((anterior ?? 0) + 1)}?`}
      </h2>
      <p className="font-body text-sm leading-5 text-foreground">
        Vale a partir de hoje. As instruções de cocho mudam na próxima sincronização dos celulares.
        {anterior === null ? null : ` Os meses passados continuam medidos pela v${String(anterior)}.`}
      </p>
    </div>
  );
}

function TabelaDoResumo({ resumo, nomeDoSuplemento }: Pick<PropsDoResumo, 'resumo' | 'nomeDoSuplemento'>) {
  const anterior = resumo.versaoPublicada;
  const proxima = String((anterior ?? 0) + 1);
  return (
    <div role="table" aria-label="Resumo por suplemento no ano" className="mx-6 flex flex-col border border-border">
      <Linha
        destaque="cabecalho"
        celulas={[
          'Suplemento no ano',
          anterior === null ? 'kg · anterior' : `kg · v${String(anterior)}`,
          `kg · v${proxima}`,
          'Diferença',
          `Sacos · v${proxima}`,
          `R$ · v${proxima}`,
          'Diferença',
        ]}
      />
      {resumo.calculo.totaisDoAno.map((total) => (
        <Linha
          key={total.suplemento}
          destaque="comum"
          celulas={linhaDoSuplemento(resumo, total, nomeDoSuplemento(total.suplemento))}
        />
      ))}
      <Linha destaque="total" celulas={linhaDoCusto(resumo)} />
      <Linha destaque="comum" celulas={linhaDoCustoPorCabeca(resumo)} />
    </div>
  );
}

function NotasDoResumo({
  resumo,
  nomeDoSuplemento,
  erro,
}: Pick<PropsDoResumo, 'resumo' | 'nomeDoSuplemento' | 'erro'>) {
  const proxima = String((resumo.versaoPublicada ?? 0) + 1);
  const precos = resumo.versao.suplementos.flatMap(({ suplemento, custoPorKg }) =>
    typeof custoPorKg === 'number' ? [`${nomeDoSuplemento(suplemento)} ${formatarReaisPorKg(custoPorKg)}`] : [],
  );
  return (
    <div className="flex flex-col gap-3 px-6 pt-4 pb-6">
      {resumo.totalDoAno.temSuplementoSemPreco ? (
        <p className="font-body text-xs leading-4 text-muted-foreground">
          * sem os suplementos sem preço: kg e sacos estão certos; só o R$ fica de fora.
        </p>
      ) : null}
      <div className="flex items-start gap-2 bg-secondary px-3 py-2.5 font-body text-[13px] leading-[18px] text-foreground">
        <span className="shrink-0 font-semibold">{`Fica guardado na v${proxima}:`}</span>
        <span>
          {`as cabeças planejadas, o R$/kg de cada suplemento (${precos.join(' · ')}) e o peso do saco. Se o preço do insumo mudar depois, a v${proxima} não muda.`}
        </span>
      </div>
      {erro === undefined ? null : (
        <p role="alert" className="font-body text-rotulo text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}

export function ResumoDaPublicacao(props: PropsDoResumo) {
  const idDoTitulo = useId();
  const principal = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const gatilho = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    principal.current?.focus();
    return () => gatilho?.focus();
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-veu p-8">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idDoTitulo}
        onKeyDown={(evento) => {
          prenderFoco(evento, props.aoVoltar);
        }}
        className="flex w-[860px] max-w-full flex-col bg-card shadow-sobreposta"
      >
        <CabecalhoDoResumo idDoTitulo={idDoTitulo} ano={props.ano} resumo={props.resumo} />
        <TabelaDoResumo resumo={props.resumo} nomeDoSuplemento={props.nomeDoSuplemento} />
        <NotasDoResumo resumo={props.resumo} nomeDoSuplemento={props.nomeDoSuplemento} erro={props.erro} />
        <div className="flex items-center justify-end gap-3 bg-secondary px-6 py-4">
          <Botao variante="secundario" onClick={props.aoVoltar}>
            Voltar ao rascunho
          </Botao>
          <Botao
            ref={principal}
            carregando={props.publicando === 'sim'}
            textoCarregando="Publicando…"
            onClick={props.aoPublicar}
          >
            {`Publicar v${String((props.resumo.versaoPublicada ?? 0) + 1)}`}
          </Botao>
        </div>
      </div>
    </div>
  );
}
