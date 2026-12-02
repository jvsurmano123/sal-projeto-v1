import type { PastoDaLista } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { numero } from './formatos.ts';
import { DialogoDosPastos } from './DialogoDosPastos.tsx';

function tituloDaExclusao(pastos: ReadonlyArray<PastoDaLista>): string {
  const [unico] = pastos;
  if (pastos.length === 1 && unico !== undefined) return `Excluir o pasto ${unico.nome}?`;
  return `Excluir ${String(pastos.length)} pastos selecionados?`;
}

function AvisoDosLotes({ pastos }: { readonly pastos: ReadonlyArray<PastoDaLista> }) {
  const comLote = pastos.filter((pasto) => pasto.lotes.length > 0);
  if (comLote.length === 0) return null;
  const cabecas = comLote.flatMap((pasto) => pasto.lotes).reduce((total, lote) => total + lote.cabecas, 0);
  const nomes = comLote.map((pasto) => pasto.nome).join(' e ');
  return (
    <p>
      {`${nomes} ${comLote.length === 1 ? 'tem lote' : 'têm lotes'} com animais (${numero(cabecas)} cab). Pastos com lote ativo impedem a exclusão: transfira ou encerre o lote antes.`}
    </p>
  );
}

export function DialogoDeExclusao(props: {
  readonly pastos: ReadonlyArray<PastoDaLista>;
  readonly excluindo: 'sim' | 'nao';
  readonly erro: string | undefined;
  readonly aoConfirmar: () => void;
  readonly aoCancelar: () => void;
}) {
  const { pastos } = props;
  return (
    <DialogoDosPastos
      id="exclusao-dos-pastos"
      titulo={tituloDaExclusao(pastos)}
      aoCancelar={props.aoCancelar}
      acoes={
        <>
          <Botao variante="secundario" onClick={props.aoCancelar} disabled={props.excluindo === 'sim'}>
            Cancelar
          </Botao>
          <Botao
            variante="perigo"
            carregando={props.excluindo === 'sim'}
            textoCarregando="Excluindo…"
            onClick={props.aoConfirmar}
          >
            {pastos.length === 1 ? 'Excluir pasto' : 'Excluir'}
          </Botao>
        </>
      }
    >
      <AvisoDosLotes pastos={pastos} />
      <p>
        {`${pastos.length === 1 ? 'O pasto sai' : 'Os pastos saem'} da lista e das contas de lotação, e os cochos ${pastos.length === 1 ? 'dele' : 'deles'} deixam de aparecer. O histórico fica guardado.`}
      </p>
      {props.erro === undefined ? null : (
        <p role="alert" className="font-semibold text-destructive">
          {props.erro}
        </p>
      )}
    </DialogoDosPastos>
  );
}
