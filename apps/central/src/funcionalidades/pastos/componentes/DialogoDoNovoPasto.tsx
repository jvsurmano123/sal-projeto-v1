import type { NomeNaPastagem } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { DialogoDosPastos } from './DialogoDosPastos.tsx';
import type { ErrosDoCadastro } from './errosDoCadastro.ts';
import { CampoDoRetiro } from './CampoDoRetiro.tsx';
import { lerNumero } from './formatos.ts';

export type NovoPasto = { readonly nome: string; readonly retiroId: string; readonly areaFormada: number };

function AcoesDoNovoPasto(props: {
  readonly salvando: 'sim' | 'nao';
  readonly aoCadastrar: () => void;
  readonly aoCancelar: () => void;
}) {
  return (
    <>
      <Botao variante="secundario" onClick={props.aoCancelar} disabled={props.salvando === 'sim'}>
        Cancelar
      </Botao>
      <Botao
        variante="primario"
        carregando={props.salvando === 'sim'}
        textoCarregando="Cadastrando…"
        onClick={props.aoCadastrar}
      >
        Cadastrar pasto
      </Botao>
    </>
  );
}

export function DialogoDoNovoPasto(props: {
  readonly retiros: ReadonlyArray<NomeNaPastagem>;
  readonly salvando: 'sim' | 'nao';
  readonly erros: ErrosDoCadastro;
  readonly aoCadastrar: (pasto: NovoPasto) => void;
  readonly aoCancelar: () => void;
}) {
  const [nome, setNome] = useState('');
  const [retiroId, setRetiroId] = useState(props.retiros[0]?.id ?? '');
  const [area, setArea] = useState('');
  return (
    <DialogoDosPastos
      id="novo-pasto"
      titulo="Novo pasto"
      aoCancelar={props.aoCancelar}
      acoes={
        <AcoesDoNovoPasto
          salvando={props.salvando}
          aoCancelar={props.aoCancelar}
          aoCadastrar={() => {
            props.aoCadastrar({ nome, retiroId, areaFormada: lerNumero(area) });
          }}
        />
      }
    >
      <p className="text-muted-foreground">
        Depois de cadastrar, escolha a forrageira e a área efetiva no pasto para ele entrar na lotação.
      </p>
      <CampoDeTexto
        rotulo="Nome do pasto"
        value={nome}
        erro={props.erros.nome}
        onChange={(evento) => {
          setNome(evento.target.value);
        }}
      />
      <CampoDoRetiro retiros={props.retiros} retiroId={retiroId} erro={props.erros.retiroId} aoMudar={setRetiroId} />
      <NumeroComUnidade
        rotulo="Área formada"
        unidade="ha"
        inputMode="decimal"
        value={area}
        erro={props.erros.areaFormada}
        onChange={(evento) => {
          setArea(evento.target.value);
        }}
      />
      {props.erros.geral === undefined ? null : (
        <p role="alert" className="font-semibold text-destructive">
          {props.erros.geral}
        </p>
      )}
    </DialogoDosPastos>
  );
}
