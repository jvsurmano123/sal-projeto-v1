import { Botao } from '@central/ui';
import { useId, useState } from 'react';

type LeituraDasRacas = 'somente' | 'editar';

function ChipsDeRacas(props: {
  readonly racas: readonly string[];
  readonly aoMudar: (racas: readonly string[]) => void;
  readonly leitura: LeituraDasRacas;
}) {
  if (props.racas.length === 0)
    return <p className="text-sm leading-5 text-muted-foreground">Nenhuma raça cadastrada.</p>;
  return (
    <ul aria-label="Raças" className="flex flex-wrap gap-2">
      {props.racas.map((raca) => (
        <li
          key={raca}
          className="inline-flex items-center gap-1.5 rounded-[3px] bg-secondary py-1.5 pr-1.5 pl-2.5 text-[13px] leading-4 font-medium text-foreground"
        >
          {raca}
          {props.leitura === 'somente' ? null : (
            <button
              type="button"
              aria-label={`Excluir raça ${raca}`}
              className="flex size-6 cursor-pointer items-center justify-center hover:bg-border"
              onClick={() => {
                props.aoMudar(props.racas.filter((item) => item !== raca));
              }}
            >
              <span aria-hidden="true">✕</span>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ListaDeRacas(props: {
  readonly racas: readonly string[];
  readonly aoMudar: (racas: readonly string[]) => void;
  readonly leitura?: LeituraDasRacas;
}) {
  const [nova, setNova] = useState('');
  const [erro, setErro] = useState<string>();
  const idDoErro = useId();
  const leitura = props.leitura ?? 'editar';
  const adicionar = () => {
    const nome = nova.trim();
    if (nome === '') setErro('Escreva o nome da raça.');
    else if (props.racas.some((raca) => raca.toLowerCase() === nome.toLowerCase()))
      setErro('Esta raça já está na lista.');
    else {
      props.aoMudar([...props.racas, nome]);
      setNova('');
      setErro(undefined);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm leading-5 font-medium text-foreground">Raças da fazenda</p>
      <ChipsDeRacas racas={props.racas} aoMudar={props.aoMudar} leitura={leitura} />
      {leitura === 'somente' ? (
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          As raças vêm do cadastro do rebanho e ainda não mudam por aqui.
        </p>
      ) : (
        <div className="flex gap-2">
          <input
            type="text"
            aria-label="Nova raça"
            aria-describedby={erro === undefined ? undefined : idDoErro}
            placeholder="Nome da raça (ex: Nelore)"
            value={nova}
            onChange={(evento) => {
              setNova(evento.target.value);
              setErro(undefined);
            }}
            className="h-10 min-w-0 flex-1 border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground"
          />
          <Botao type="button" variante="secundario" aria-label="Adicionar raça" onClick={adicionar}>
            Adicionar
          </Botao>
        </div>
      )}
      {erro === undefined ? null : (
        <p id={idDoErro} className="text-[13px] leading-[18px] text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
