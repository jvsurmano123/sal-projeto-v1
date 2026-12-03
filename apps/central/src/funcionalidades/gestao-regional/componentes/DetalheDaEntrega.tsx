import { Botao } from '@central/ui';
import { useState } from 'react';
import { TextoLongo } from '../../comum';
import type { EntregaParaAprovar } from '../tiposDasAprovacoes.ts';
import { ouSemBase } from './SemBase.tsx';

export type DecisaoDaEntrega = 'aprovada' | 'devolvida';

function Resumo({ entrega }: { readonly entrega: EntregaParaAprovar }) {
  const itens = [
    { rotulo: 'Células alteradas', valor: ouSemBase(entrega.celulasAlteradas) },
    {
      rotulo: 'Núcleo previsto (12 meses)',
      valor: ouSemBase(entrega.nucleoPrevistoEmToneladas, (toneladas) => `+${toneladas.toLocaleString('pt-BR')} t`),
    },
    { rotulo: 'Fora da tolerância', valor: ouSemBase(entrega.foraDaTolerancia) },
  ];
  return (
    <section className="flex flex-col gap-3 border-b border-border px-6 py-5">
      <h3 className="font-body text-base font-semibold">Resumo de impacto</h3>
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {itens.map(({ rotulo, valor }) => (
          <div key={rotulo} className="flex flex-col">
            <dt className="text-[13px] text-muted-foreground">{rotulo}</dt>
            <dd
              className={`text-2xl font-semibold tabular-nums ${rotulo === 'Fora da tolerância' && entrega.foraDaTolerancia === 0 ? 'text-status-ok' : ''}`}
            >
              {valor}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function versaoDe(texto: string, ancora: '^' | '') {
  return new RegExp(`${ancora}v\\d+`).exec(texto)?.[0];
}

function rotulosDasVersoes(entrega: EntregaParaAprovar) {
  const anterior = versaoDe(entrega.baseadoEm, '^');
  const atual = versaoDe(entrega.titulo, '');
  if (anterior === undefined || atual === undefined) return { anterior: 'Antes', atual: 'Agora' };
  return { anterior, atual };
}

function tituloDaDiferenca(entrega: EntregaParaAprovar) {
  const anterior = versaoDe(entrega.baseadoEm, '^');
  return anterior === undefined ? 'Diferença para a versão anterior' : `Diferença para a ${anterior}`;
}

function Diferenca({ entrega }: { readonly entrega: EntregaParaAprovar }) {
  const versoes = rotulosDasVersoes(entrega);
  if (entrega.diferenca.length === 0) {
    return <p className="text-sm text-muted-foreground">Sem comparação de células para esta entrega.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table aria-label={tituloDaDiferenca(entrega)} className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            <th scope="col" className="px-3 py-2 text-left">
              Categoria · mês
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              {versoes.anterior}
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              {versoes.atual}
            </th>
            <th scope="col" className="px-3 py-2 text-left">
              Suplemento
            </th>
          </tr>
        </thead>
        <tbody>
          {entrega.diferenca.map((item) => (
            <tr key={item.categoria} className="border-t border-border">
              <th scope="row" className="px-3 py-2 text-left font-normal">
                {item.categoria}
              </th>
              <td className="px-3 py-2 text-right text-muted-foreground line-through">{item.de}</td>
              <td className="px-3 py-2 text-right font-semibold">{item.para}</td>
              <td className="px-3 py-2 text-left">{item.suplemento}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pt-2 text-xs text-muted-foreground">g/cab/dia</p>
    </div>
  );
}

export function DetalheDaEntrega(props: {
  readonly entrega: EntregaParaAprovar;
  readonly aoDecidir: (decisao: DecisaoDaEntrega, comentario: string) => void;
}) {
  const { entrega } = props;
  const [comentario, setComentario] = useState('');
  return (
    <article className="flex flex-col border border-border bg-card">
      <header className="flex flex-col gap-2 border-b border-border px-6 py-5">
        <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Entrega para aprovar · consultor marcado (D-171)
        </p>
        <h2 className="font-display text-titulo-2 font-semibold">{entrega.titulo}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-[3px] bg-secondary px-2 py-0.5 text-xs font-semibold">{entrega.estado}</span>
          <p className="text-[13px] text-muted-foreground">
            baseado na {entrega.baseadoEm} · depois de aprovado, o consultor publica e entrega
          </p>
        </div>
      </header>
      <Resumo entrega={entrega} />
      <section className="flex flex-col gap-2 border-b border-border px-6 py-5">
        <h3 className="font-body text-base font-semibold">{tituloDaDiferenca(entrega)}</h3>
        <Diferenca entrega={entrega} />
      </section>
      <div className="flex flex-col gap-1.5 px-6 py-5">
        <TextoLongo rotulo="Comentário para o consultor" valor={comentario} aoMudar={setComentario} />
        <p className="text-[13px] text-muted-foreground">Obrigatório para devolver.</p>
      </div>
      <div className="flex flex-wrap justify-end gap-3 border-t border-border bg-secondary px-6 py-4">
        <Botao
          variante="secundario"
          disabled={comentario.trim() === ''}
          onClick={() => {
            props.aoDecidir('devolvida', comentario);
          }}
        >
          Devolver com comentário
        </Botao>
        <Botao
          onClick={() => {
            props.aoDecidir('aprovada', comentario);
          }}
        >
          Aprovar
        </Botao>
      </div>
    </article>
  );
}
