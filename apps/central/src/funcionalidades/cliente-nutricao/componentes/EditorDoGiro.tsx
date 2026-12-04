import type { DadosDoConfinamentoDaTelaDeNutricao, GiroDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Cartao } from '../../cliente/index.ts';
import { CamposDoGiro } from './FormularioDoGiro.tsx';
import { formularioDoGiro, giroDoFormulario, type Formulario } from './giroDoFormulario.ts';

export function EditorDoGiro(props: {
  readonly giro: GiroDoConfinamentoDaTelaDeNutricao | undefined;
  readonly lotes: ReadonlyArray<DadosDoConfinamentoDaTelaDeNutricao['lotes'][number]>;
  readonly retiros: DadosDoConfinamentoDaTelaDeNutricao['retirosDaFazenda'];
  readonly salvando: 'sim' | 'nao';
  readonly erro: string | null;
  readonly aoSalvar: (giro: Readonly<Record<string, unknown>>) => void;
  readonly aoCancelar: () => void;
}) {
  const [formulario, setFormulario] = useState<Formulario>(() =>
    formularioDoGiro(props.giro, props.lotes, props.retiros),
  );
  const mudar = (campo: keyof Formulario, valor: string) => {
    setFormulario((atual) => ({ ...atual, [campo]: valor }));
  };
  return (
    <Cartao
      titulo={props.giro === undefined ? 'Novo giro de confinamento' : `Editar ${props.giro.id}`}
      acao={
        <Botao variante="texto" onClick={props.aoCancelar}>
          Fechar
        </Botao>
      }
    >
      <CamposDoGiro formulario={formulario} lotes={props.lotes} retiros={props.retiros} aoMudar={mudar} />
      {props.erro === null ? null : (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
          {props.erro}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Botao
          disabled={props.salvando === 'sim'}
          onClick={() => {
            props.aoSalvar(giroDoFormulario(formulario));
          }}
        >
          {props.salvando === 'sim' ? 'Salvando…' : 'Salvar giro'}
        </Botao>
      </div>
    </Cartao>
  );
}
