import type { Visita } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Entrada } from '../../comum';
import type { EnviarNaVisita } from './PassosDaVisita.tsx';

export function MudarAgendamento(props: {
  readonly visita: Visita;
  readonly aoEnviar: EnviarNaVisita;
  readonly aoCancelar: () => void;
}) {
  const [dia, setDia] = useState(props.visita.dia);
  const [hora, setHora] = useState(props.visita.hora.slice(0, 5));
  return (
    <div className="flex max-w-[560px] flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Entrada rotulo="Dia" type="date" valor={dia} aoMudar={setDia} />
        <Entrada rotulo="Hora" type="time" valor={hora} aoMudar={setHora} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Botao
          variante="secundario"
          onClick={() => {
            props.aoEnviar({ tipo: 'remarcar', dia, hora });
          }}
        >
          Remarcar
        </Botao>
        <Botao variante="texto" onClick={props.aoCancelar}>
          Cancelar visita
        </Botao>
      </div>
    </div>
  );
}
