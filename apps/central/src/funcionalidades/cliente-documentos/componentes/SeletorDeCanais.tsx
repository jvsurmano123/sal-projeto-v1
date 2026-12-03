import { ChipDeFiltro } from '../../cliente/index.ts';

const CANAIS = ['WhatsApp', 'e-mail'] as const;

export function SeletorDeCanais(props: {
  readonly canais: readonly string[];
  readonly aoMudar: (canais: readonly string[]) => void;
}) {
  return (
    <div role="group" aria-label="Canais de envio" className="flex flex-wrap gap-2">
      {CANAIS.map((canal) => (
        <ChipDeFiltro
          key={canal}
          ativo={props.canais.includes(canal) ? 'sim' : 'nao'}
          aoClicar={() => {
            props.aoMudar(
              props.canais.includes(canal) ? props.canais.filter((outro) => outro !== canal) : [...props.canais, canal],
            );
          }}
        >
          {canal}
        </ChipDeFiltro>
      ))}
    </div>
  );
}
