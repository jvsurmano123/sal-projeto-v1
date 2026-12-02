import type { ForrageiraDoPadrao, NomeNaPastagem } from '@central/aplicacao';
import { NumeroComUnidade } from '@central/ui';
import { useId } from 'react';
import { CampoDoRetiro } from './CampoDoRetiro.tsx';
import type { ErrosDoCadastro } from './errosDoCadastro.ts';
import type { ErrosDoFormulario, FormularioDoAjuste } from './formularioDoAjuste.ts';
import { lerNumero, numero } from './formatos.ts';

const PERCENTUAL = 100;
const CAIXA = 'flex h-10 items-center border border-input bg-card px-3 text-sm leading-[18px] text-foreground';
const ROTULO = 'text-sm leading-[18px] font-medium text-foreground';

function CampoDaForrageira(props: {
  readonly forrageiraId: string;
  readonly forrageiras: ReadonlyArray<ForrageiraDoPadrao>;
  readonly aoMudar: (forrageiraId: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-[1.4] flex-col gap-1.5">
      <label htmlFor={id} className={ROTULO}>
        Forrageira
      </label>
      <select
        id={id}
        value={props.forrageiraId}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className={CAIXA}
      >
        {props.forrageiras.map((forrageira) => (
          <option key={forrageira.forrageiraId} value={forrageira.forrageiraId}>
            {forrageira.nome}
          </option>
        ))}
      </select>
    </div>
  );
}

function CampoDaAreaEfetiva(props: {
  readonly areaFormada: number;
  readonly areaEfetiva: string;
  readonly erro: string | undefined;
  readonly aoMudar: (areaEfetiva: string) => void;
}) {
  const usados = (lerNumero(props.areaEfetiva) / PERCENTUAL) * props.areaFormada;
  return (
    <div className="flex flex-1 flex-col gap-1">
      <NumeroComUnidade
        rotulo="Área efetiva (AEE)"
        unidade="%"
        value={props.areaEfetiva}
        erro={props.erro}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
      />
      {Number.isNaN(usados) ? null : (
        <p className="text-xs leading-4 text-muted-foreground tabular-nums">
          = {numero(usados, 1)} ha usados nas contas
        </p>
      )}
    </div>
  );
}

export type CadastroNoCartao = {
  readonly retiros: ReadonlyArray<NomeNaPastagem>;
  readonly retiroId: string;
  readonly areaFormada: string;
  readonly erros: ErrosDoCadastro;
  readonly aoMudarRetiro: (retiroId: string) => void;
  readonly aoMudarAreaFormada: (areaFormada: string) => void;
};

export function CartaoDoCadastro(props: {
  readonly cadastro: CadastroNoCartao;
  readonly forrageiras: ReadonlyArray<ForrageiraDoPadrao>;
  readonly formulario: FormularioDoAjuste;
  readonly erros: ErrosDoFormulario;
  readonly aoMudarForrageira: (forrageiraId: string) => void;
  readonly aoMudarAreaEfetiva: (areaEfetiva: string) => void;
}) {
  const { formulario, cadastro } = props;
  return (
    <section
      aria-labelledby="titulo-do-cadastro"
      className="flex flex-1 flex-col gap-4 border border-border bg-card px-6 py-5"
    >
      <h3 id="titulo-do-cadastro" className="text-titulo-3 font-semibold text-foreground">
        Cadastro
      </h3>
      <div className="flex gap-3">
        <CampoDoRetiro
          retiros={cadastro.retiros}
          retiroId={cadastro.retiroId}
          erro={cadastro.erros.retiroId}
          aoMudar={cadastro.aoMudarRetiro}
        />
        <CampoDaForrageira
          forrageiraId={formulario.forrageiraId}
          forrageiras={props.forrageiras}
          aoMudar={props.aoMudarForrageira}
        />
      </div>
      <div className="flex gap-3">
        <NumeroComUnidade
          className="flex-1"
          rotulo="Área formada"
          unidade="ha"
          inputMode="decimal"
          value={cadastro.areaFormada}
          erro={cadastro.erros.areaFormada}
          onChange={(evento) => {
            cadastro.aoMudarAreaFormada(evento.target.value);
          }}
        />
        <CampoDaAreaEfetiva
          areaFormada={lerNumero(cadastro.areaFormada)}
          areaEfetiva={formulario.areaEfetiva}
          erro={props.erros.areaEfetiva}
          aoMudar={props.aoMudarAreaEfetiva}
        />
      </div>
    </section>
  );
}
