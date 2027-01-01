import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';

export function EscolhaDoRetiro({ aoEscolher }: { readonly aoEscolher: () => void }) {
  const { campo, retiros, retiroId, escolherRetiro } = useFazendaNoCampo();
  return (
    <fieldset className="flex flex-col gap-2 border-b border-border bg-secondary px-4 py-3">
      <legend className="sr-only">Retiro</legend>
      {campo.foto.retiros
        .filter(({ id }) => retiros.includes(id))
        .map(({ id, nome }) => (
          <label key={id} className="flex min-h-12 items-center gap-3 border-2 border-input bg-card px-3 text-base">
            <input
              type="radio"
              name="retiro"
              checked={retiroId === id}
              onChange={() => {
                escolherRetiro(id);
                aoEscolher();
              }}
              className="size-5"
            />
            {nome}
          </label>
        ))}
    </fieldset>
  );
}
