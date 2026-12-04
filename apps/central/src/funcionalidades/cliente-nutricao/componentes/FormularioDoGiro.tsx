import type { DadosDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';
import type { Formulario } from './giroDoFormulario.ts';

function CampoDoGiro(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly tipo: string;
  readonly aoMudar: (valor: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-medium text-foreground">
      {props.rotulo}
      <input
        type={props.tipo}
        value={props.valor}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className="h-11 border border-input bg-card px-3 text-sm font-normal lg:h-10"
      />
    </label>
  );
}

function SeletorDoGiro(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly opcoes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly vazio: string;
  readonly aoMudar: (valor: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-medium text-foreground">
      {props.rotulo}
      <select
        value={props.valor}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className="h-11 border border-input bg-card px-3 text-sm font-normal lg:h-10"
      >
        <option value="">{props.vazio}</option>
        {props.opcoes.map((opcao) => (
          <option key={opcao.id} value={opcao.id}>
            {opcao.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

function SeletoresDoGiro(props: {
  readonly formulario: Formulario;
  readonly lotes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly retiros: DadosDoConfinamentoDaTelaDeNutricao['retirosDaFazenda'];
  readonly aoMudar: (campo: keyof Formulario, valor: string) => void;
}) {
  return (
    <>
      <SeletorDoGiro
        rotulo="Lote"
        valor={props.formulario.loteId}
        opcoes={props.lotes}
        vazio="Sem lote"
        aoMudar={(valor) => {
          props.aoMudar('loteId', valor);
        }}
      />
      <SeletorDoGiro
        rotulo="Retiro"
        valor={props.formulario.retiroId}
        opcoes={props.retiros}
        vazio="Sem retiro"
        aoMudar={(valor) => {
          props.aoMudar('retiroId', valor);
        }}
      />
    </>
  );
}

export function CamposDoGiro(props: {
  readonly formulario: Formulario;
  readonly lotes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly retiros: DadosDoConfinamentoDaTelaDeNutricao['retirosDaFazenda'];
  readonly aoMudar: (campo: keyof Formulario, valor: string) => void;
}) {
  const { formulario, aoMudar } = props;
  const campo = (rotulo: string, chave: keyof Formulario, tipo = 'text') => (
    <CampoDoGiro
      rotulo={rotulo}
      valor={formulario[chave]}
      tipo={tipo}
      aoMudar={(valor) => {
        aoMudar(chave, valor);
      }}
    />
  );
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SeletoresDoGiro formulario={formulario} lotes={props.lotes} retiros={props.retiros} aoMudar={aoMudar} />
      {campo('Currais', 'currais')}
      {campo('Entrada', 'entrada', 'date')}
      {campo('Saída', 'saida', 'date')}
      {campo('Cabeças', 'cabecas', 'number')}
      {campo('Peso de entrada (kg)', 'pesoEntradaKg', 'number')}
      {campo('Peso de saída (kg)', 'pesoSaidaKg', 'number')}
      {campo('Nutrição R$/cab/dia', 'nutricaoCabDia', 'number')}
      {campo('Operacional R$/cab/dia', 'operacionalCabDia', 'number')}
      {campo('Preço da arroba na venda', 'precoArrobaVenda', 'number')}
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-foreground">
        Situação
        <select
          value={formulario.situacao}
          onChange={(evento) => {
            aoMudar('situacao', evento.target.value);
          }}
          className="h-11 border border-input bg-card px-3 text-sm font-normal lg:h-10"
        >
          <option value="em-andamento">Em andamento</option>
          <option value="finalizado">Finalizado</option>
        </select>
      </label>
    </div>
  );
}
