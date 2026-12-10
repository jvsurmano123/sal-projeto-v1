import type { CategoriaDoPlanoDaTelaDePlanos, EntradaDaTelaDePlanos, SistemaDaTelaDePlanos } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { FiltroPorChips } from '../../cliente/index.ts';
import { numero } from './calculosDoPlano.ts';
import { DialogoDeEntrada, DialogoDeRealizada, type DadosDaEntrada } from './DialogosDeEntrada.tsx';
import { LinhaDaEntrada, type AcaoDaEntrada } from './LinhaDaEntrada.tsx';

type Filtro = 'todas' | 'planejada' | 'realizada';

type Aberto = { readonly tipo: 'nova' } | { readonly tipo: 'editar' | 'realizar'; readonly id: string };

type Mudancas = {
  readonly aoAdicionar: (entrada: DadosDaEntrada) => void;
  readonly aoEditar: (id: string, entrada: DadosDaEntrada) => void;
  readonly aoMudarSituacao: (id: string, situacao: EntradaDaTelaDePlanos['situacao'], cabecasReais?: number) => void;
  readonly aoApagar: (id: string) => void;
};

const COLUNAS = [
  ['Entrada', ''],
  ['Sistema', ''],
  ['Cabeças', 'text-right'],
  ['Dias', 'text-right'],
  ['Saída p/ abate', 'text-right'],
  ['Situação', ''],
  ['Ações', 'text-right'],
] as const;

const SITUACAO_DA_ACAO: Partial<Record<AcaoDaEntrada, EntradaDaTelaDePlanos['situacao']>> = {
  cancelar: 'cancelada',
  voltar: 'planejada',
  reativar: 'planejada',
};

function Dialogos(props: {
  readonly aberto: Aberto | undefined;
  readonly entradas: readonly EntradaDaTelaDePlanos[];
  readonly sistemas: readonly SistemaDaTelaDePlanos[];
  readonly categorias: readonly CategoriaDoPlanoDaTelaDePlanos[];
  readonly mudancas: Mudancas;
  readonly aoFechar: () => void;
}) {
  const { aberto, mudancas } = props;
  if (aberto === undefined) return null;
  if (aberto.tipo === 'nova') {
    return (
      <DialogoDeEntrada
        sistemas={props.sistemas}
        categorias={props.categorias}
        inicial={undefined}
        aoFechar={props.aoFechar}
        aoConfirmar={(entrada) => {
          mudancas.aoAdicionar(entrada);
          props.aoFechar();
        }}
      />
    );
  }
  const alvo = props.entradas.find((entrada) => entrada.id === aberto.id);
  if (alvo === undefined) return null;
  if (aberto.tipo === 'editar') {
    return (
      <DialogoDeEntrada
        sistemas={props.sistemas}
        categorias={props.categorias}
        inicial={alvo}
        aoFechar={props.aoFechar}
        aoConfirmar={(entrada) => {
          mudancas.aoEditar(alvo.id, entrada);
          props.aoFechar();
        }}
      />
    );
  }
  return (
    <DialogoDeRealizada
      entrada={alvo}
      nomeDoSistema={props.sistemas.find((sistema) => sistema.id === alvo.sistemaId)?.nome ?? alvo.sistemaId}
      aoFechar={props.aoFechar}
      aoConfirmar={(cabecasReais) => {
        mudancas.aoMudarSituacao(alvo.id, 'realizada', cabecasReais);
        props.aoFechar();
      }}
    />
  );
}

function BarraDasEntradas(props: {
  readonly filtro: Filtro;
  readonly aoFiltrar: (filtro: Filtro) => void;
  readonly resumo: string;
  readonly aoNova: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <FiltroPorChips
        rotulo="Situação das entradas"
        valor={props.filtro}
        aoMudar={props.aoFiltrar}
        opcoes={[
          { valor: 'todas', rotulo: 'Todas' },
          { valor: 'planejada', rotulo: 'Planejadas' },
          { valor: 'realizada', rotulo: 'Realizadas' },
        ]}
      />
      <span className="grow text-sm text-muted-foreground">{props.resumo}</span>
      <Botao variante="secundario" onClick={props.aoNova}>
        + Nova entrada
      </Botao>
    </div>
  );
}

function TabelaDeEntradas(props: {
  readonly entradas: readonly EntradaDaTelaDePlanos[];
  readonly sistemas: readonly SistemaDaTelaDePlanos[];
  readonly aoAgir: (id: string, acao: AcaoDaEntrada) => void;
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Entradas do plano" className="w-full min-w-[760px] border-collapse text-left text-sm">
        <thead className="bg-secondary text-xs font-semibold">
          <tr>
            {COLUNAS.map(([titulo, alinhamento]) => (
              <th key={titulo} scope="col" className={`px-3 py-2.5 ${alinhamento}`}>
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {props.entradas.map((entrada) => (
            <LinhaDaEntrada
              key={entrada.id}
              entrada={entrada}
              nomeDoSistema={props.sistemas.find((sistema) => sistema.id === entrada.sistemaId)?.nome ?? ''}
              aoAgir={(acao) => {
                props.aoAgir(entrada.id, acao);
              }}
            />
          ))}
        </tbody>
      </table>
      {props.entradas.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Nenhuma entrada no plano ainda. Use “+ Nova entrada”.</p>
      ) : null}
    </div>
  );
}

export function EntradasDoPlano(
  props: Mudancas & {
    readonly entradas: readonly EntradaDaTelaDePlanos[];
    readonly sistemas: readonly SistemaDaTelaDePlanos[];
    readonly categorias: readonly CategoriaDoPlanoDaTelaDePlanos[];
  },
) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [aberto, setAberto] = useState<Aberto | undefined>();
  const visiveis = props.entradas.filter((entrada) => filtro === 'todas' || entrada.situacao === filtro);
  const total = props.entradas.reduce((soma, entrada) => soma + entrada.cabecas, 0);
  const agir = (id: string, acao: AcaoDaEntrada) => {
    const situacao = SITUACAO_DA_ACAO[acao];
    if (acao === 'realizar' || acao === 'editar') setAberto({ tipo: acao, id });
    else if (acao === 'apagar') props.aoApagar(id);
    else if (situacao !== undefined) props.aoMudarSituacao(id, situacao);
  };
  return (
    <div className="flex flex-col gap-3">
      <BarraDasEntradas
        filtro={filtro}
        aoFiltrar={setFiltro}
        resumo={`${String(props.entradas.length)} entradas · ${numero(total)} cab`}
        aoNova={() => {
          setAberto({ tipo: 'nova' });
        }}
      />
      <TabelaDeEntradas entradas={visiveis} sistemas={props.sistemas} aoAgir={agir} />
      <Dialogos
        aberto={aberto}
        entradas={props.entradas}
        sistemas={props.sistemas}
        categorias={props.categorias}
        mudancas={props}
        aoFechar={() => {
          setAberto(undefined);
        }}
      />
    </div>
  );
}
