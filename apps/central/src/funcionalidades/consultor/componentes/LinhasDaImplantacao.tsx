import type { ReactNode } from 'react';
import { textoDoNumero } from '../../comum';
import type { OpcaoComId, PastoDaImplantacao } from '../tipos.ts';

const CAIXA = 'h-11 w-full min-w-0 rounded-none border border-input bg-card px-2 text-sm text-foreground md:h-9';

export function CampoDeLinha(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
  readonly tipo?: 'text' | 'number' | 'month';
}) {
  return (
    <input
      aria-label={props.rotulo}
      type={props.tipo ?? 'text'}
      value={props.valor}
      onChange={(evento) => {
        props.aoMudar(evento.target.value);
      }}
      className={CAIXA}
    />
  );
}

export function EscolhaDeLinha(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly opcoes: ReadonlyArray<{ readonly valor: string; readonly rotulo: string; readonly bloqueada?: 'sim' }>;
  readonly aoMudar: (valor: string) => void;
}) {
  return (
    <select
      aria-label={props.rotulo}
      value={props.valor}
      onChange={(evento) => {
        props.aoMudar(evento.target.value);
      }}
      className={CAIXA}
    >
      {props.opcoes.map((opcao) => (
        <option
          key={opcao.valor}
          value={opcao.valor}
          disabled={opcao.bloqueada === 'sim' && opcao.valor !== props.valor}
        >
          {opcao.rotulo}
          {opcao.bloqueada === 'sim' && opcao.valor !== props.valor ? ' (ocupado)' : ''}
        </option>
      ))}
    </select>
  );
}

function comUnidade(valor: number | null, unidade: string) {
  return valor === null ? 'sem base' : `${textoDoNumero(valor)} ${unidade}`;
}

function LinhaEmGrade(props: { readonly colunas: string; readonly children: ReactNode }) {
  return <li className={`grid items-center gap-2 border-t border-border py-2 ${props.colunas}`}>{props.children}</li>;
}

export function LinhasDosPastos(props: {
  readonly pastos: ReadonlyArray<PastoDaImplantacao>;
  readonly retiros: ReadonlyArray<OpcaoComId>;
  readonly aoMudar: (id: string, parte: Partial<PastoDaImplantacao>) => void;
}) {
  const opcoes = props.retiros.map(({ id, nome }) => ({ valor: id, rotulo: nome }));
  return (
    <ul aria-label="Pastos da fazenda">
      {props.pastos.map((pasto) => (
        <LinhaEmGrade key={pasto.id} colunas="grid-cols-2 md:grid-cols-[2fr_1.5fr_1fr_1fr]">
          <CampoDeLinha
            rotulo={`Nome do pasto ${pasto.nome}`}
            valor={pasto.nome}
            aoMudar={(nome) => {
              props.aoMudar(pasto.id, { nome });
            }}
          />
          <EscolhaDeLinha
            rotulo={`Retiro de ${pasto.nome}`}
            valor={pasto.retiro}
            opcoes={opcoes}
            aoMudar={(retiro) => {
              props.aoMudar(pasto.id, { retiro });
            }}
          />
          <span className="text-sm tabular-nums">{comUnidade(pasto.areaHa, 'ha')}</span>
          <span className="text-sm tabular-nums">{comUnidade(pasto.capacidadeUa, 'UA')}</span>
        </LinhaEmGrade>
      ))}
    </ul>
  );
}
