import type { PastoDaLista, RetiroDaLista } from '@central/aplicacao';

export type Marcacao = 'marcar' | 'desmarcar';

export type SelecaoDosPastos = {
  readonly selecionados: ReadonlySet<string>;
  readonly aoMarcar: (pastoIds: ReadonlyArray<string>, marcacao: Marcacao) => void;
};

const CAIXA_DE_SELECAO = 'size-4 cursor-pointer accent-primary';

export function CaixaDoPasto({ pasto, selecao }: { readonly pasto: PastoDaLista; readonly selecao: SelecaoDosPastos }) {
  return (
    <td
      className="w-11 pl-4"
      onClick={(evento) => {
        evento.stopPropagation();
      }}
    >
      <input
        type="checkbox"
        aria-label={`Selecionar ${pasto.nome}`}
        checked={selecao.selecionados.has(pasto.pastoId)}
        onChange={(evento) => {
          selecao.aoMarcar([pasto.pastoId], evento.target.checked ? 'marcar' : 'desmarcar');
        }}
        className={CAIXA_DE_SELECAO}
      />
    </td>
  );
}

export function CaixaDeTodos({
  retiros,
  selecao,
}: {
  readonly retiros: ReadonlyArray<RetiroDaLista>;
  readonly selecao: SelecaoDosPastos;
}) {
  const pastoIds = retiros.flatMap((retiro) => retiro.pastos.map((pasto) => pasto.pastoId));
  const todos = pastoIds.length > 0 && pastoIds.every((pastoId) => selecao.selecionados.has(pastoId));
  return (
    <th scope="col" className="px-0 py-2.5 pl-4 text-left">
      <input
        type="checkbox"
        aria-label="Selecionar todos os pastos mostrados"
        checked={todos}
        onChange={(evento) => {
          selecao.aoMarcar(pastoIds, evento.target.checked ? 'marcar' : 'desmarcar');
        }}
        className={CAIXA_DE_SELECAO}
      />
    </th>
  );
}
