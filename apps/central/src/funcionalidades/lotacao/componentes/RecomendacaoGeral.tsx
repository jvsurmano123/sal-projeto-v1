import type { Epoca } from '@central/dominio';
import { nomeDaEpoca } from '../exibicao.ts';
import type { ModoDaRecomendacao } from './LinhaDoPasto.tsx';

export function RecomendacaoGeral({
  epoca,
  modo,
  texto,
  aoEscrever,
}: {
  readonly epoca: Epoca;
  readonly modo: ModoDaRecomendacao;
  readonly texto: string;
  readonly aoEscrever: (texto: string) => void;
}) {
  const titulo = `Recomendação de manejo para ${epoca === 'aguas' ? 'as' : 'a'} ${nomeDaEpoca(epoca)}`;
  return (
    <section
      aria-labelledby="titulo-da-recomendacao"
      className="flex grow basis-0 flex-col gap-2.5 border border-border bg-card px-4 py-5 md:px-6"
    >
      <h3 id="titulo-da-recomendacao" className="text-titulo-3 font-semibold text-foreground">
        {titulo}
      </h3>
      {modo === 'editar' ? (
        <textarea
          aria-labelledby="titulo-da-recomendacao"
          aria-describedby="nota-da-recomendacao"
          value={texto}
          rows={3}
          onChange={(evento) => {
            aoEscrever(evento.target.value);
          }}
          placeholder="O que a fazenda deve fazer nesta época"
          className="block w-full resize-y border border-input bg-card px-3 py-2.5 font-body text-sm leading-[21px] text-foreground placeholder:text-muted-foreground focus:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
      ) : (
        <p className="border border-border px-3 py-2.5 text-sm leading-[21px] text-foreground">
          {texto === '' ? 'Sem recomendação geral.' : texto}
        </p>
      )}
      <p id="nota-da-recomendacao" className="text-xs leading-4 text-muted-foreground">
        Escrita pelo consultor; o sistema não sugere movimento de lote (D-099). Vai no PDF de entrega depois de
        publicar.
      </p>
    </section>
  );
}
