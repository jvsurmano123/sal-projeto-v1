import type { OperacaoDeTratoDaTelaDePastagem } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { decimal, type OperacaoInformada } from './calculosDosTratos.ts';

export type { OperacaoInformada } from './calculosDosTratos.ts';

export type InsumoDoDialogo = { readonly id: string; readonly nome: string };

export type PastoDoDialogo = { readonly pastoId: string; readonly nome: string; readonly areaHa: number };

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

type Escolhido = { readonly pastoId: string; readonly area: string };

type Rascunho = {
  readonly nome: string;
  readonly insumoId: string;
  readonly dose: string;
  readonly mes: number;
  readonly escolhidos: readonly Escolhido[];
};

function areaEmTexto(areaHa: number) {
  return String(areaHa).replace('.', ',');
}

function rascunhoInicial(props: {
  readonly inicial?: OperacaoDeTratoDaTelaDePastagem | undefined;
  readonly insumos: readonly InsumoDoDialogo[];
  readonly mesAtual: number;
}): Rascunho {
  const { inicial } = props;
  if (inicial === undefined) {
    return { nome: '', insumoId: props.insumos[0]?.id ?? '', dose: '', mes: props.mesAtual, escolhidos: [] };
  }
  return {
    nome: inicial.nome,
    insumoId: inicial.insumoId,
    dose: areaEmTexto(inicial.doseKgHa),
    mes: inicial.mesNumero,
    escolhidos: inicial.pastosDoPlano.map((pasto) => ({ pastoId: pasto.pastoId, area: areaEmTexto(pasto.areaHa) })),
  };
}

type ParteDoPasto = { readonly informado: { pastoId: string; areaHa: number } } | { readonly erro: string };

function parteDoPasto(pasto: PastoDoDialogo, area: string): ParteDoPasto {
  const areaHa = decimal(area);
  if (!Number.isFinite(areaHa) || areaHa <= 0) return { erro: `Informe a área de ${pasto.nome} (maior que zero).` };
  if (areaHa > pasto.areaHa)
    return { erro: `A área de ${pasto.nome} passa da área oficial (${areaEmTexto(pasto.areaHa)} ha).` };
  return { informado: { pastoId: pasto.pastoId, areaHa } };
}

function validar(rascunho: Rascunho, pastos: readonly PastoDoDialogo[]): OperacaoInformada | string {
  if (rascunho.nome.trim() === '') return 'Dê um nome à operação (ex.: Calagem dez/26).';
  if (rascunho.insumoId === '') return 'Escolha o insumo da operação.';
  const dose = decimal(rascunho.dose);
  if (!Number.isFinite(dose) || dose <= 0) return 'Informe a dose em kg por hectare (maior que zero).';
  if (rascunho.escolhidos.length === 0) return 'Escolha pelo menos um pasto.';
  const informados: { pastoId: string; areaHa: number }[] = [];
  for (const escolhido of rascunho.escolhidos) {
    const pasto = pastos.find((conhecido) => conhecido.pastoId === escolhido.pastoId);
    if (pasto === undefined) continue;
    const parte = parteDoPasto(pasto, escolhido.area);
    if ('erro' in parte) return parte.erro;
    informados.push(parte.informado);
  }
  return {
    nome: rascunho.nome.trim(),
    insumoId: rascunho.insumoId,
    doseKgHa: dose,
    mes: rascunho.mes,
    pastos: informados,
  };
}

function LinhaDoPasto(props: {
  readonly pasto: PastoDoDialogo;
  readonly escolhido: Escolhido | undefined;
  readonly aoMarcar: (marcado: boolean) => void;
  readonly aoMudarArea: (area: string) => void;
}) {
  const { pasto, escolhido } = props;
  const semArea = pasto.areaHa <= 0;
  return (
    <div className="flex flex-col gap-2 border-b border-border py-2">
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={escolhido !== undefined}
          disabled={semArea}
          onChange={(evento) => {
            props.aoMarcar(evento.target.checked);
          }}
          className="size-5 accent-primary"
        />
        {pasto.nome} · {semArea ? 'sem área oficial' : `${areaEmTexto(pasto.areaHa)} ha`}
      </label>
      {escolhido === undefined ? null : (
        <NumeroComUnidade
          rotulo={`Área em ${pasto.nome}`}
          unidade="ha"
          value={escolhido.area}
          onChange={(evento) => {
            props.aoMudarArea(evento.target.value);
          }}
        />
      )}
    </div>
  );
}

function CamposDaOperacao(props: {
  readonly rascunho: Rascunho;
  readonly insumos: readonly InsumoDoDialogo[];
  readonly aoMudar: (novo: Partial<Rascunho>) => void;
}) {
  return (
    <>
      <CampoDeTexto
        rotulo="Operação"
        value={props.rascunho.nome}
        onChange={(evento) => {
          props.aoMudar({ nome: evento.target.value });
        }}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Seletor
          rotulo="Insumo"
          valor={props.rascunho.insumoId}
          opcoes={props.insumos.map((insumo) => ({ valor: insumo.id, rotulo: insumo.nome }))}
          aoMudar={(insumoId) => {
            props.aoMudar({ insumoId });
          }}
        />
        <NumeroComUnidade
          rotulo="Dose"
          unidade="kg/ha"
          value={props.rascunho.dose}
          onChange={(evento) => {
            props.aoMudar({ dose: evento.target.value });
          }}
        />
        <Seletor
          rotulo="Mês"
          valor={String(props.rascunho.mes)}
          opcoes={MESES.map((mes, indice) => ({ valor: String(indice + 1), rotulo: mes }))}
          aoMudar={(mes) => {
            props.aoMudar({ mes: Number(mes) });
          }}
        />
      </div>
    </>
  );
}

function CampoDePastos(props: {
  readonly pastos: readonly PastoDoDialogo[];
  readonly escolhidos: readonly Escolhido[];
  readonly aoMudar: (escolhidos: readonly Escolhido[]) => void;
}) {
  const { pastos, escolhidos } = props;
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1 text-[13px] font-medium">Pastos e área</legend>
      {pastos.map((pasto) => {
        const escolhido = escolhidos.find((conhecido) => conhecido.pastoId === pasto.pastoId);
        return (
          <LinhaDoPasto
            key={pasto.pastoId}
            pasto={pasto}
            escolhido={escolhido}
            aoMarcar={(marcado) => {
              props.aoMudar(
                marcado
                  ? [...escolhidos, { pastoId: pasto.pastoId, area: areaEmTexto(pasto.areaHa) }]
                  : escolhidos.filter((conhecido) => conhecido.pastoId !== pasto.pastoId),
              );
            }}
            aoMudarArea={(area) => {
              props.aoMudar(
                escolhidos.map((conhecido) =>
                  conhecido.pastoId === pasto.pastoId ? { ...conhecido, area } : conhecido,
                ),
              );
            }}
          />
        );
      })}
    </fieldset>
  );
}

export function DialogoDeOperacao(props: {
  readonly insumos: readonly InsumoDoDialogo[];
  readonly pastos: readonly PastoDoDialogo[];
  readonly mesAtual: number;
  readonly inicial?: OperacaoDeTratoDaTelaDePastagem | undefined;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (operacao: OperacaoInformada) => void;
}) {
  const [rascunho, setRascunho] = useState(() => rascunhoInicial(props));
  const [erro, setErro] = useState<string>();
  const confirmar = () => {
    const resultado = validar(rascunho, props.pastos);
    if (typeof resultado === 'string') setErro(resultado);
    else props.aoConfirmar(resultado);
  };
  const mudar = (novo: Partial<Rascunho>) => {
    setRascunho((atual) => ({ ...atual, ...novo }));
  };
  const semInsumos = props.insumos.length === 0;
  return (
    <Dialogo
      forma="modal"
      titulo={props.inicial === undefined ? 'Nova operação' : 'Editar operação'}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao disabled={semInsumos} onClick={confirmar}>
            Aplicar ao rascunho
          </Botao>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">Entra no rascunho do plano de tratos e vale depois de publicar.</p>
      <CamposDaOperacao rascunho={rascunho} insumos={props.insumos} aoMudar={mudar} />
      <CampoDePastos
        pastos={props.pastos}
        escolhidos={rascunho.escolhidos}
        aoMudar={(escolhidos) => {
          mudar({ escolhidos });
        }}
      />
      {semInsumos ? (
        <p className="text-sm text-muted-foreground">
          A fazenda não tem insumo ativo no estoque. Cadastre no estoque antes.
        </p>
      ) : null}
      {erro === undefined ? null : (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </Dialogo>
  );
}
