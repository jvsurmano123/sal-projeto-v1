import type { SistemaDaTelaDePlanos } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { numero } from './calculosDoPlano.ts';

type Acoes = {
  readonly aoEditar: () => void;
  readonly aoAlternar: (id: string) => void;
  readonly aoApagar: (id: string) => void;
};

const COLUNAS = [
  ['Nome', ''],
  ['Dias padrão', 'text-right'],
  ['Capacidade', 'text-right'],
  ['Entradas', 'text-right'],
  ['Situação', ''],
  ['Ações', 'text-right'],
] as const;

function AcoesDoSistema(props: Acoes & { readonly sistema: SistemaDaTelaDePlanos; readonly entradas: number }) {
  const { sistema } = props;
  const alternar = () => {
    props.aoAlternar(sistema.id);
  };
  if (sistema.ativo === 'sim') {
    return (
      <>
        <Botao variante="texto" onClick={props.aoEditar}>
          Editar
        </Botao>
        <Botao variante="texto" onClick={alternar}>
          Desativar
        </Botao>
      </>
    );
  }
  return (
    <>
      <Botao variante="texto" onClick={alternar}>
        Reativar
      </Botao>
      {props.entradas === 0 ? (
        <Botao
          variante="texto"
          onClick={() => {
            props.aoApagar(sistema.id);
          }}
        >
          Apagar
        </Botao>
      ) : null}
    </>
  );
}

function LinhaDoSistema(props: Acoes & { readonly sistema: SistemaDaTelaDePlanos; readonly entradas: number }) {
  const { sistema } = props;
  return (
    <tr className="border-t border-border">
      <td className="px-3 py-2">{sistema.nome}</td>
      <td className="px-3 py-2 text-right">{sistema.diasPadrao ?? '—'}</td>
      <td className="px-3 py-2 text-right">
        {sistema.capacidade === null ? (
          <span className="text-muted-foreground">sem limite</span>
        ) : (
          `${numero(sistema.capacidade)} cab`
        )}
      </td>
      <td className="px-3 py-2 text-right">{props.entradas}</td>
      <td className={`px-3 py-2 ${sistema.ativo === 'sim' ? 'text-status-ok' : 'text-muted-foreground'}`}>
        {sistema.ativo === 'sim' ? 'Ativo' : 'Desativado'}
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap justify-end gap-x-3">
          <AcoesDoSistema {...props} />
        </div>
      </td>
    </tr>
  );
}

export function SistemasDeTerminacao(
  props: Acoes & {
    readonly sistemas: readonly SistemaDaTelaDePlanos[];
    readonly entradasPorSistema: Readonly<Record<string, number>>;
    readonly aoNovo: () => void;
  },
) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Cadastre os sistemas que a fazenda usa (confinamento, semiconfinamento, sequestro, terminação a pasto…).
          Também aparecem em Cadastro › Estrutura.
        </p>
        <Botao variante="secundario" onClick={props.aoNovo}>
          + Novo sistema
        </Botao>
      </div>
      <div className="overflow-x-auto border border-border bg-card">
        <table aria-label="Sistemas de terminação" className="w-full min-w-[640px] border-collapse text-left text-sm">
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
            {props.sistemas.map((sistema) => (
              <LinhaDoSistema
                key={sistema.id}
                sistema={sistema}
                entradas={props.entradasPorSistema[sistema.id] ?? 0}
                aoEditar={props.aoEditar}
                aoAlternar={props.aoAlternar}
                aoApagar={props.aoApagar}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-muted-foreground">
        Só dá para apagar um sistema que nunca foi usado. Se ele já tem entradas, desative em vez de apagar.
      </p>
    </div>
  );
}
