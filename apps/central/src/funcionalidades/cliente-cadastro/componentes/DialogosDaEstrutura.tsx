import type { RetiroDaTelaDeCadastro } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';

function Rodape(props: {
  readonly textoDoBotao: string;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  return (
    <>
      <Botao variante="secundario" onClick={props.aoFechar}>
        Cancelar
      </Botao>
      <Botao onClick={props.aoConfirmar}>{props.textoDoBotao}</Botao>
    </>
  );
}

export function DialogoDeRetiro(props: {
  readonly aoFechar: () => void;
  readonly aoConfirmar: (nome: string) => void;
}) {
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState<string>();
  return (
    <Dialogo
      forma="modal"
      titulo="Novo retiro"
      aoFechar={props.aoFechar}
      rodape={
        <Rodape
          textoDoBotao="Salvar retiro"
          aoFechar={props.aoFechar}
          aoConfirmar={() => {
            if (nome.trim() === '') setErro('Dê um nome ao retiro.');
            else props.aoConfirmar(nome.trim());
          }}
        />
      }
    >
      <CampoDeTexto
        rotulo="Nome do retiro"
        value={nome}
        erro={erro}
        onChange={(evento) => {
          setNome(evento.target.value);
          setErro(undefined);
        }}
      />
    </Dialogo>
  );
}

export function DialogoDePasto(props: {
  readonly retiros: readonly RetiroDaTelaDeCadastro[];
  readonly aoFechar: () => void;
  readonly aoConfirmar: (pasto: { readonly nome: string; readonly retiroId: string; readonly areaHa: number }) => void;
}) {
  const [nome, setNome] = useState('');
  const [retiroId, setRetiroId] = useState(props.retiros[0]?.id ?? '');
  const [area, setArea] = useState('');
  const [erro, setErro] = useState<string>();
  const salvar = () => {
    const areaHa = Number(area.replace(',', '.'));
    if (nome.trim() === '') setErro('Dê um nome ao pasto.');
    else if (retiroId === '') setErro('Escolha o retiro do pasto.');
    else if (!Number.isFinite(areaHa) || areaHa <= 0) setErro('Informe a área formada em hectares.');
    else props.aoConfirmar({ nome: nome.trim(), retiroId, areaHa });
  };
  return (
    <Dialogo
      forma="modal"
      titulo="Novo pasto"
      aoFechar={props.aoFechar}
      rodape={<Rodape textoDoBotao="Salvar pasto" aoFechar={props.aoFechar} aoConfirmar={salvar} />}
    >
      <CampoDeTexto
        rotulo="Nome do pasto"
        value={nome}
        onChange={(evento) => {
          setNome(evento.target.value);
          setErro(undefined);
        }}
      />
      <Seletor
        rotulo="Retiro"
        valor={retiroId}
        opcoes={props.retiros.map((retiro) => ({ valor: retiro.id, rotulo: retiro.nome }))}
        aoMudar={setRetiroId}
      />
      <NumeroComUnidade
        rotulo="Área formada"
        unidade="ha"
        inputMode="decimal"
        value={area}
        onChange={(evento) => {
          setArea(evento.target.value);
        }}
      />
      {erro === undefined ? null : (
        <p role="alert" className="text-[13px] text-destructive">
          {erro}
        </p>
      )}
    </Dialogo>
  );
}

export function DialogoDeExclusaoDeRetiro(props: {
  readonly retiro: RetiroDaTelaDeCadastro;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const { retiro } = props;
  return (
    <Dialogo
      forma="modal"
      titulo={`Excluir ${retiro.nome}?`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="perigo" onClick={props.aoConfirmar}>
            Excluir retiro
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-foreground">
        Este retiro tem {retiro.pastos} pastos, {retiro.currais} currais, {retiro.cochos} cochos e {retiro.pluviometros}{' '}
        pluviômetros. Eles saem do cadastro junto com o retiro; o histórico lançado continua guardado.
      </p>
    </Dialogo>
  );
}
