import { useId } from 'react';

export function RecomendacaoDoConsultor({
  modo,
  texto,
  aoEscrever,
}: {
  readonly modo: 'editar' | 'ler';
  readonly texto: string;
  readonly aoEscrever: (texto: string) => void;
}) {
  const idDoCampo = useId();
  const idDaAjuda = useId();
  return (
    <section
      aria-labelledby={`${idDoCampo}-titulo`}
      className="flex grow-[0.8] basis-0 flex-col gap-2 border border-border bg-card px-6 py-5"
    >
      <h3 id={`${idDoCampo}-titulo`} className="text-[13px] leading-4 font-medium text-muted-foreground">
        Decisão do consultor
      </h3>
      <p id={idDaAjuda} className="text-sm leading-[21px] text-foreground">
        O sistema só mostra o déficit. A saída (silagem, venda antecipada, vedação, suplementação) é sua e vai no
        comentário da entrega.
      </p>
      {modo === 'editar' ? (
        <>
          <label htmlFor={idDoCampo} className="text-sm leading-5 font-medium text-foreground">
            Recomendação do consultor
          </label>
          <textarea
            id={idDoCampo}
            aria-describedby={idDaAjuda}
            value={texto}
            onChange={(evento) => {
              aoEscrever(evento.target.value);
            }}
            rows={4}
            className="min-h-24 resize-y border border-input bg-card px-3 py-2 text-sm leading-5 text-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
        </>
      ) : (
        <p className="border-l-3 border-border pl-3 text-sm leading-5 whitespace-pre-line text-foreground">
          {texto === '' ? 'Sem recomendação escrita.' : texto}
        </p>
      )}
    </section>
  );
}
