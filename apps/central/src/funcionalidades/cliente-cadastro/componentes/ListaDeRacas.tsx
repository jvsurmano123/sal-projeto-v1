import { Botao, CampoDeTexto } from '@central/ui';
import { useState } from 'react';
import { Cartao } from '../../cliente/index.ts';

export function ListaDeRacas(props: {
  readonly racas: readonly string[];
  readonly aoMudar: (racas: readonly string[]) => void;
}) {
  const [nova, setNova] = useState('');
  const [erro, setErro] = useState<string>();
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
    <Cartao titulo="Raças da fazenda">
      {props.racas.length === 0 ? (
        <p className="text-sm leading-5 text-muted-foreground">Nenhuma raça cadastrada.</p>
      ) : (
        <ul aria-label="Raças" className="flex flex-col divide-y divide-border text-sm leading-5">
          {props.racas.map((raca) => (
            <li key={raca} className="flex items-center justify-between gap-3 py-1.5">
              <span className="text-foreground">{raca}</span>
              <Botao
                variante="texto"
                aria-label={`Excluir raça ${raca}`}
                onClick={() => {
                  props.aoMudar(props.racas.filter((item) => item !== raca));
                }}
              >
                Excluir
              </Botao>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1">
          <CampoDeTexto
            rotulo="Nova raça"
            value={nova}
            erro={erro}
            onChange={(evento) => {
              setNova(evento.target.value);
              setErro(undefined);
            }}
          />
        </div>
        <Botao type="button" variante="secundario" onClick={adicionar}>
          Adicionar raça
        </Botao>
      </div>
    </Cartao>
  );
}
