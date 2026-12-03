import { Botao } from '@central/ui';
import type { ReactNode } from 'react';
import { textoDoNumero } from '../../comum';
import type { LoteDaImplantacao, OpcaoComId, PastoDaImplantacao } from '../tipos.ts';

const CAIXA = 'h-11 w-full min-w-0 rounded-none border border-input bg-card px-2 text-sm text-foreground md:h-9';

export function CampoDeLinha(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
  readonly tipo?: 'text' | 'number';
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

type PropsDaLinhaDoLote = {
  readonly lote: LoteDaImplantacao;
  readonly lotes: ReadonlyArray<LoteDaImplantacao>;
  readonly pastos: ReadonlyArray<OpcaoComId>;
  readonly categorias: ReadonlyArray<OpcaoComId>;
  readonly aoMudar: (id: string, parte: Partial<LoteDaImplantacao>) => void;
  readonly aoRemover: (id: string) => void;
};

function LinhaDoLote(props: PropsDaLinhaDoLote) {
  const { lote } = props;
  const ocupados = props.lotes.filter((outro) => outro.id !== lote.id).map((outro) => outro.pasto);
  const pastos = [
    { valor: '', rotulo: 'Escolha o pasto' },
    ...props.pastos.map(({ id, nome }): { valor: string; rotulo: string; bloqueada?: 'sim' } =>
      ocupados.includes(id) ? { valor: id, rotulo: nome, bloqueada: 'sim' } : { valor: id, rotulo: nome },
    ),
  ];
  const categorias = [
    { valor: '', rotulo: 'Escolha a categoria' },
    ...props.categorias.map(({ id, nome }) => ({ valor: id, rotulo: nome })),
  ];
  return (
    <LinhaEmGrade colunas="grid-cols-2 md:grid-cols-[1.5fr_1fr_1.5fr_1.5fr_auto]">
      <CampoDeLinha
        rotulo={`Nome do lote ${lote.nome}`}
        valor={lote.nome}
        aoMudar={(nome) => {
          props.aoMudar(lote.id, { nome });
        }}
      />
      <CampoDeLinha
        rotulo={`Cabeças de ${lote.nome}`}
        tipo="number"
        valor={String(lote.cabecas)}
        aoMudar={(texto) => {
          props.aoMudar(lote.id, { cabecas: Number(texto) });
        }}
      />
      <EscolhaDeLinha
        rotulo={`Pasto de ${lote.nome}`}
        valor={lote.pasto}
        opcoes={pastos}
        aoMudar={(pasto) => {
          props.aoMudar(lote.id, { pasto });
        }}
      />
      <EscolhaDeLinha
        rotulo={`Categoria de ${lote.nome}`}
        valor={lote.categoria}
        opcoes={categorias}
        aoMudar={(categoria) => {
          props.aoMudar(lote.id, { categoria });
        }}
      />
      <Botao
        variante="secundario"
        aria-label={`Remover ${lote.nome}`}
        onClick={() => {
          props.aoRemover(lote.id);
        }}
      >
        Remover
      </Botao>
    </LinhaEmGrade>
  );
}

export function LinhasDosLotes(props: Omit<PropsDaLinhaDoLote, 'lote'>) {
  return (
    <ul aria-label="Lotes em massa">
      {props.lotes.map((lote) => (
        <LinhaDoLote key={lote.id} {...props} lote={lote} />
      ))}
    </ul>
  );
}
