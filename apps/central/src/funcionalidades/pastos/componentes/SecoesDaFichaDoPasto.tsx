import type { FichaDoPasto, PastoDaLista } from '@central/aplicacao';
import { SecaoDaVedacaoPlanejada, diaCurto } from './SecaoDaVedacaoPlanejada.tsx';

function SecaoDaUltimaAvaliacao({ ficha }: { readonly ficha: FichaDoPasto | undefined }) {
  const avaliacao = ficha?.ultimaAvaliacao ?? null;
  return (
    <section aria-label="Última avaliação" className="flex flex-col gap-2 border border-border bg-card p-4">
      <h3 className="font-semibold text-foreground">Última avaliação</h3>
      {avaliacao === null ? (
        <p className="text-sm text-muted-foreground">Sem base: ainda não há avaliação deste pasto.</p>
      ) : (
        <div className="flex flex-col gap-1 text-sm text-foreground">
          <span>
            {diaCurto(avaliacao.dia)} · condição {avaliacao.condicao ?? 'sem base'}
          </span>
          <span>Invasoras: {avaliacao.infestacao === null ? 'sem base' : String(avaliacao.infestacao)} de 5</span>
          <span>Aguada: {avaliacao.aguada ?? 'sem base'}</span>
          <span>Cerca: {avaliacao.cerca ?? 'sem base'}</span>
        </div>
      )}
    </section>
  );
}

function SecaoDaOcupacao({ ficha }: { readonly ficha: FichaDoPasto | undefined }) {
  const lotes = ficha?.ocupacao?.lotes ?? [];
  return (
    <section aria-label="Ocupação do pasto" className="flex flex-col gap-2 border border-border bg-card p-4">
      <h3 className="font-semibold text-foreground">Ocupação</h3>
      {lotes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum lote neste pasto agora.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {lotes.map((lote) => (
            <li key={lote.nome} className="flex justify-between gap-2">
              <span className="text-foreground">{lote.nome}</span>
              <span className="tabular-nums text-muted-foreground">{lote.cabecas.toLocaleString('pt-BR')} cabeças</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SecaoDosTratos({ ficha }: { readonly ficha: FichaDoPasto | undefined }) {
  return (
    <section aria-label="Tratos do pasto" className="flex flex-col gap-2 border border-border bg-card p-4">
      <h3 className="font-semibold text-foreground">Tratos</h3>
      {ficha === undefined ? (
        <p className="text-sm text-muted-foreground">Carregando os tratos…</p>
      ) : ficha.tratos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum trato executado neste pasto.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {ficha.tratos.map((trato) => (
            <li
              key={`${trato.dia}-${trato.operacao}-${String(trato.areaFeitaHa)}`}
              className="flex flex-wrap justify-between gap-2"
            >
              <span className="text-foreground">
                {trato.operacao} · {trato.areaFeitaHa.toLocaleString('pt-BR')} ha
              </span>
              <span className="text-muted-foreground">{diaCurto(trato.dia)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LinhaDoTempo({ ficha }: { readonly ficha: FichaDoPasto }) {
  if (ficha.linhaDoTempo.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Ainda não há avaliação, trato nem vedação registrados neste pasto.
      </p>
    );
  }
  return (
    <ol aria-label="Linha do tempo do pasto" className="flex flex-col">
      {ficha.linhaDoTempo.map((evento) => (
        <li
          key={`${evento.tipo}-${evento.dia}-${evento.titulo}-${evento.detalhe}`}
          className="border-t border-border py-2 first:border-t-0"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">{evento.titulo}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{diaCurto(evento.dia)}</span>
          </div>
          <span className="text-sm text-muted-foreground">{evento.detalhe}</span>
        </li>
      ))}
    </ol>
  );
}

function SecaoDaLinhaDoTempo({ ficha }: { readonly ficha: FichaDoPasto | undefined }) {
  return (
    <section aria-label="Linha do tempo do pasto" className="flex flex-col gap-2 border border-border bg-card p-4">
      <h3 className="font-semibold text-foreground">Linha do tempo</h3>
      {ficha === undefined ? (
        <p className="text-sm text-muted-foreground">Carregando a linha do tempo…</p>
      ) : (
        <LinhaDoTempo ficha={ficha} />
      )}
    </section>
  );
}

export function SecoesDaFichaDoPasto(props: {
  readonly pasto: PastoDaLista;
  readonly fazendaId: string;
  readonly ficha: FichaDoPasto | undefined;
  readonly aoMudar: () => void;
}) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SecaoDaUltimaAvaliacao ficha={props.ficha} />
        <SecaoDaOcupacao ficha={props.ficha} />
      </div>
      <SecaoDosTratos ficha={props.ficha} />
      <SecaoDaVedacaoPlanejada
        pastoId={props.pasto.pastoId}
        fazendaId={props.fazendaId}
        ficha={props.ficha}
        aoMudar={props.aoMudar}
      />
      <SecaoDaLinhaDoTempo ficha={props.ficha} />
    </>
  );
}
