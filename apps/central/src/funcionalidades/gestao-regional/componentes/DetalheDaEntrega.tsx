import { Botao } from '@central/ui';
import { useState } from 'react';
import { TextoLongo } from '../../comum';
import type { EntregaParaAprovar } from '../tiposDasAprovacoes.ts';

export type DecisaoDaEntrega = 'aprovada' | 'devolvida';

function Resumo({ entrega }: { readonly entrega: EntregaParaAprovar }) {
  const itens = [
    { rotulo: 'Células alteradas', valor: String(entrega.celulasAlteradas) },
    { rotulo: 'Núcleo previsto (12 meses)', valor: `+${entrega.nucleoPrevistoEmToneladas.toLocaleString('pt-BR')} t` },
    { rotulo: 'Fora da tolerância', valor: String(entrega.foraDaTolerancia) },
  ];
  return (
    <section className="flex flex-col gap-2 border-t border-border pt-4">
      <h3 className="text-titulo-3 font-semibold">Resumo de impacto</h3>
      <dl className="grid grid-cols-3 gap-3">
        {itens.map(({ rotulo, valor }) => (
          <div key={rotulo} className="flex flex-col">
            <dt className="text-[13px] text-muted-foreground">{rotulo}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Diferenca({ entrega }: { readonly entrega: EntregaParaAprovar }) {
  if (entrega.diferenca.length === 0) {
    return <p className="text-sm text-muted-foreground">Sem comparação de células para esta entrega.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table aria-label="Diferença para a versão anterior" className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            <th scope="col" className="px-3 py-2 text-left">
              Categoria · mês
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              Antes
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              Agora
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
      <p className="pt-2 text-[13px] text-muted-foreground">g/cab/dia</p>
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
    <article className="flex flex-col gap-4 border border-border bg-card p-4 md:p-5">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Entrega para aprovar · consultor marcado (D-171)
        </p>
        <h2 className="font-display text-titulo-2 font-semibold">{entrega.titulo}</h2>
        <p className="text-sm text-muted-foreground">
          {entrega.estado} · baseada na {entrega.baseadoEm} · depois de aprovado, o consultor publica e entrega.
        </p>
      </header>
      <Resumo entrega={entrega} />
      <section className="flex flex-col gap-2 border-t border-border pt-4">
        <h3 className="text-titulo-3 font-semibold">Diferença para a versão anterior</h3>
        <Diferenca entrega={entrega} />
      </section>
      <TextoLongo rotulo="Comentário para o consultor" valor={comentario} aoMudar={setComentario} />
      <p className="text-[13px] text-muted-foreground">Obrigatório para devolver.</p>
      <div className="flex flex-wrap justify-end gap-3 bg-secondary p-3">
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
