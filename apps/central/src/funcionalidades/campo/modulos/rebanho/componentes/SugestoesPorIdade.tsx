import type { PacoteDoCampo, SugestaoDeCategoria } from '@central/dominio';
import { Lightbulb } from 'lucide-react';
import { numero } from '../../../componentes/formatos.ts';
import { nomeDaCategoria } from '../apoioDoRebanho.ts';

export type PropsSugestoesPorIdade = {
  readonly foto: PacoteDoCampo;
  readonly sugestoes: ReadonlyArray<SugestaoDeCategoria>;
  readonly aoAplicar: (sugestao: SugestaoDeCategoria) => void;
};

export function SugestoesPorIdade({ foto, sugestoes, aoAplicar }: PropsSugestoesPorIdade) {
  if (sugestoes.length === 0) {
    return <p className="text-base leading-6">Nenhum lote chegou à idade de mudar de categoria.</p>;
  }
  return (
    <section aria-label="Sugestões pela idade" className="flex flex-col gap-2">
      <h2 className="flex items-center gap-2 text-base leading-5 font-semibold">
        <Lightbulb aria-hidden="true" size={20} />
        {`Sugestões pela idade (${String(sugestoes.length)})`}
      </h2>
      <ul className="flex flex-col gap-2">
        {sugestoes.map((sugestao) => (
          <li
            key={`${sugestao.lote.id}-${sugestao.composicaoId}`}
            className="flex flex-col gap-2 border-2 border-status-warning bg-status-warning-soft p-3"
          >
            <span className="text-base leading-5 font-semibold">{sugestao.lote.nome}</span>
            <span className="text-base leading-5">
              {`${numero(sugestao.cabecas)} cab com ${numero(sugestao.idadeEmMeses)} meses: ${nomeDaCategoria(foto, sugestao.deId)} para ${nomeDaCategoria(foto, sugestao.paraId)}`}
            </span>
            <button
              type="button"
              onClick={() => {
                aoAplicar(sugestao);
              }}
              className="min-h-12 border-2 border-foreground bg-card text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary"
            >
              {`Aplicar em ${sugestao.lote.nome}`}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
