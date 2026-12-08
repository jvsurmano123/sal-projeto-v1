import type { CapatazDaTelaDeCadastro, PastoDaTelaDeCadastro, RetiroDaTelaDeCadastro } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';

export function Rodape(props: {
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

function CapatazesDoRetiro(props: {
  readonly capatazes: readonly CapatazDaTelaDeCadastro[];
  readonly escolhidos: readonly string[];
  readonly aoMudar: (escolhidos: readonly string[]) => void;
}) {
  const alternar = (usuarioId: string) => {
    props.aoMudar(
      props.escolhidos.includes(usuarioId)
        ? props.escolhidos.filter((id) => id !== usuarioId)
        : [...props.escolhidos, usuarioId],
    );
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-[13px] leading-4 font-medium text-foreground">Capatazes do retiro</legend>
      {props.capatazes.length === 0 ? (
        <p className="text-sm leading-5 text-muted-foreground">Nenhum usuário com perfil de capataz nesta fazenda.</p>
      ) : null}
      {props.capatazes.map((capataz) => (
        <label key={capataz.usuarioId} className="flex min-h-11 items-center gap-2 text-sm text-foreground lg:min-h-9">
          <input
            type="checkbox"
            checked={props.escolhidos.includes(capataz.usuarioId)}
            onChange={() => {
              alternar(capataz.usuarioId);
            }}
            className="size-4 accent-primary"
          />
          {capataz.nome}
        </label>
      ))}
    </fieldset>
  );
}

export function DialogoDeRetiro(props: {
  readonly retiro: RetiroDaTelaDeCadastro | null;
  readonly capatazes: readonly CapatazDaTelaDeCadastro[];
  readonly aoFechar: () => void;
  readonly aoConfirmar: (nome: string, capatazes: readonly string[]) => void;
}) {
  const [nome, setNome] = useState(props.retiro?.nome ?? '');
  const [escolhidos, setEscolhidos] = useState<readonly string[]>(props.retiro?.capatazes ?? []);
  const [erro, setErro] = useState<string>();
  const salvar = () => {
    if (nome.trim() === '') {
      setErro('Dê um nome ao retiro.');
      return;
    }
    props.aoConfirmar(nome.trim(), escolhidos);
  };
  return (
    <Dialogo
      forma="gaveta"
      titulo={props.retiro === null ? 'Novo retiro' : 'Editar retiro'}
      aoFechar={props.aoFechar}
      rodape={<Rodape textoDoBotao="Salvar retiro" aoFechar={props.aoFechar} aoConfirmar={salvar} />}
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
      <CapatazesDoRetiro capatazes={props.capatazes} escolhidos={escolhidos} aoMudar={setEscolhidos} />
    </Dialogo>
  );
}

function erroDoPasto(nome: string, retiroId: string, area: string): string | undefined {
  const areaHa = Number(area.replace(',', '.'));
  if (nome.trim() === '') return 'Dê um nome ao pasto.';
  if (retiroId === '') return 'Escolha o retiro do pasto.';
  if (!Number.isFinite(areaHa) || areaHa <= 0) return 'Informe a área formada em hectares.';
  return undefined;
}

function valoresIniciaisDoPasto(props: {
  readonly retiros: readonly RetiroDaTelaDeCadastro[];
  readonly pasto: PastoDaTelaDeCadastro | null;
  readonly retiroPadraoId: string | undefined;
}) {
  if (props.pasto !== null) {
    return { nome: props.pasto.nome, retiroId: props.pasto.retiroId, area: String(props.pasto.areaHa) };
  }
  const padrao = props.retiroPadraoId === undefined ? (props.retiros[0]?.id ?? '') : props.retiroPadraoId;
  return { nome: '', retiroId: padrao, area: '' };
}

export function DialogoDePasto(props: {
  readonly retiros: readonly RetiroDaTelaDeCadastro[];
  readonly pasto: PastoDaTelaDeCadastro | null;
  readonly retiroPadraoId: string | undefined;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (pasto: { readonly nome: string; readonly retiroId: string; readonly areaHa: number }) => void;
}) {
  const iniciais = valoresIniciaisDoPasto(props);
  const [nome, setNome] = useState(iniciais.nome);
  const [retiroId, setRetiroId] = useState(iniciais.retiroId);
  const [area, setArea] = useState(iniciais.area);
  const [erro, setErro] = useState<string>();
  const salvar = () => {
    const encontrado = erroDoPasto(nome, retiroId, area);
    if (encontrado !== undefined) {
      setErro(encontrado);
      return;
    }
    props.aoConfirmar({ nome: nome.trim(), retiroId, areaHa: Number(area.replace(',', '.')) });
  };
  return (
    <Dialogo
      forma="gaveta"
      titulo={props.pasto === null ? 'Novo pasto' : 'Editar pasto'}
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
        O retiro {retiro.nome} será excluído junto com os {retiro.pastos} pastos, {retiro.currais} currais,{' '}
        {retiro.cochos} cochos e {retiro.pluviometros} pluviômetros dele. O histórico lançado continua guardado.
      </p>
    </Dialogo>
  );
}
