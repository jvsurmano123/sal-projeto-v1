import { Botao } from '@central/ui';
import { useState } from 'react';
import { Dialogo } from '../../cliente/index.ts';

export function DialogoDoPeriodo(props: {
  readonly aoFechar: () => void;
  readonly aoAplicar: (rotulo: string) => void;
}) {
  const [de, setDe] = useState('2026-09-01');
  const [ate, setAte] = useState('2026-11-30');
  const formatar = (iso: string) => iso.split('-').reverse().join('/');
  return (
    <Dialogo
      forma="modal"
      titulo="Período livre"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => {
              props.aoAplicar(`${formatar(de)} – ${formatar(ate)}`);
              props.aoFechar();
            }}
          >
            Aplicar período
          </Botao>
        </>
      }
    >
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
        De
        <input
          type="date"
          value={de}
          onChange={(evento) => {
            setDe(evento.target.value);
          }}
          className="h-11 border border-input bg-card px-3 text-sm font-normal"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
        Até
        <input
          type="date"
          value={ate}
          onChange={(evento) => {
            setAte(evento.target.value);
          }}
          className="h-11 border border-input bg-card px-3 text-sm font-normal"
        />
      </label>
    </Dialogo>
  );
}
