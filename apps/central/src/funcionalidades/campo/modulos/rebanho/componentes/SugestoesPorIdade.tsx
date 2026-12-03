import type { PacoteDoCampo, SugestaoDeCategoria } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { nomeDaCategoria } from '../apoioDoRebanho.ts';

export type PropsSugestoesPorIdade = {
  readonly foto: PacoteDoCampo;
  readonly sugestoes: ReadonlyArray<SugestaoDeCategoria>;
  readonly aoAplicar: (sugestao: SugestaoDeCategoria) => void;
};

type PropsItem = {
  readonly foto: PacoteDoCampo;
  readonly sugestao: SugestaoDeCategoria;
  readonly aoAplicar: (sugestao: SugestaoDeCategoria) => void;
};

function tituloDaSugestao(foto: PacoteDoCampo, { cabecas, deId, lote }: SugestaoDeCategoria): string {
  return `${numero(cabecas)} ${nomeDaCategoria(foto, deId).toLowerCase()} do ${lote.nome}`;
}

function detalheDaSugestao(foto: PacoteDoCampo, { paraId, idadeEmMeses }: SugestaoDeCategoria): string {
  return `passam a ${nomeDaCategoria(foto, paraId).toLowerCase()} · ${numero(idadeEmMeses)} meses`;
}

function Destaque({ foto, sugestao, aoAplicar }: PropsItem) {
  return (
    <li className="flex flex-col gap-2 border-l-3 border-status-info bg-status-info-soft p-3.5">
      <span className="text-base leading-5 font-semibold">{tituloDaSugestao(foto, sugestao)}</span>
      <span className="text-base leading-5">{detalheDaSugestao(foto, sugestao)}</span>
      <button
        type="button"
        onClick={() => {
          aoAplicar(sugestao);
        }}
        className="h-12 bg-primary text-base font-semibold text-primary-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-success"
      >
        {`Aplicar em ${sugestao.lote.nome}`}
      </button>
    </li>
  );
}

function Comum({ foto, sugestao, aoAplicar }: PropsItem) {
  return (
    <li className="flex min-h-15 items-center gap-2 border border-border bg-card px-3.5 py-2">
      <span className="flex min-w-0 grow flex-col">
        <span className="text-base leading-5 font-semibold">{tituloDaSugestao(foto, sugestao)}</span>
        <span className="text-base leading-5">{detalheDaSugestao(foto, sugestao)}</span>
      </span>
      <button
        type="button"
        aria-label={`Aplicar em ${sugestao.lote.nome}`}
        onClick={() => {
          aoAplicar(sugestao);
        }}
        className="min-h-12 shrink-0 px-1 text-base font-semibold text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        Lançar ›
      </button>
    </li>
  );
}

export function SugestoesPorIdade({ foto, sugestoes, aoAplicar }: PropsSugestoesPorIdade) {
  if (sugestoes.length === 0) {
    return <p className="text-base leading-5">Nenhum lote chegou à idade de mudar de categoria.</p>;
  }
  return (
    <section aria-label="Sugestões pela idade" className="flex flex-col gap-2">
      <h2 className="font-body text-base leading-5 font-semibold tracking-widest uppercase">
        {`Sugestões pela idade · ${String(sugestoes.length)}`}
      </h2>
      <ul className="flex flex-col gap-2">
        {sugestoes.map((sugestao, posicao) =>
          posicao === 0 ? (
            <Destaque
              key={`${sugestao.lote.id}-${sugestao.composicaoId}`}
              foto={foto}
              sugestao={sugestao}
              aoAplicar={aoAplicar}
            />
          ) : (
            <Comum
              key={`${sugestao.lote.id}-${sugestao.composicaoId}`}
              foto={foto}
              sugestao={sugestao}
              aoAplicar={aoAplicar}
            />
          ),
        )}
      </ul>
    </section>
  );
}
