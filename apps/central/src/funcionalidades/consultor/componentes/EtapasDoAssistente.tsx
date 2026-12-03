export function EtapasDoAssistente(props: { readonly etapas: ReadonlyArray<string>; readonly atual: number }) {
  return (
    <ol aria-label="Etapas" className="flex flex-wrap gap-x-4 gap-y-2">
      {props.etapas.map((nome, posicao) => {
        const ativa = posicao === props.atual;
        return (
          <li
            key={nome}
            aria-current={ativa ? 'step' : undefined}
            className={`flex items-center gap-2 text-[13px] leading-4 ${ativa ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}
          >
            <span
              className={`grid size-6 place-items-center rounded-full border text-xs tabular-nums ${ativa ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card'}`}
            >
              {posicao + 1}
            </span>
            {nome}
          </li>
        );
      })}
    </ol>
  );
}
