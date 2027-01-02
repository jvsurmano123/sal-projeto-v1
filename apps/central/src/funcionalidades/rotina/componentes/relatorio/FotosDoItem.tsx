import type { ItemNoRelatorio } from '@central/dominio';
import { Botao } from '@central/ui';
import { textoDaFotoRecusada } from '../../dados/textosDasRecusas.ts';
import type { FotoNaTela } from '../../dados/fotosDaVisita.ts';
import type { EdicaoDoRelatorio } from '../../dados/useEdicaoDoRelatorio.ts';

type Foto = ItemNoRelatorio['fotos'][number];

function Imagem(props: {
  readonly foto: FotoNaTela | undefined;
  readonly descricao: string;
  readonly aoTentar: () => void;
}) {
  const { foto, descricao } = props;
  if (foto?.endereco !== undefined && foto.endereco !== null) {
    return <img src={foto.endereco} alt={descricao} className="h-44 w-full bg-secondary object-contain" />;
  }
  return (
    <div className="flex h-44 w-full flex-col items-center justify-center gap-2 bg-secondary p-2 text-center text-sm">
      {foto?.situacao === 'falhou' ? (
        <>
          <span role="alert">A foto não abriu.</span>
          <Botao
            variante="secundario"
            className="h-11"
            aria-label={`Abrir de novo a ${descricao}`}
            onClick={props.aoTentar}
          >
            Tentar de novo
          </Botao>
        </>
      ) : (
        <span role="status">Abrindo a foto…</span>
      )}
    </div>
  );
}

export function FotosDoItem(props: {
  readonly item: ItemNoRelatorio;
  readonly edicao: EdicaoDoRelatorio;
  readonly escrita: 'pode' | 'so_le';
}) {
  const { item, edicao, escrita } = props;
  if (item.fotos.length === 0) return null;
  const cartao = (foto: Foto, posicao: number) => {
    const naTela = edicao.fotosNaTela.get(foto.id);
    const descricao = `foto ${String(posicao + 1)} de ${item.pergunta}`;
    return (
      <li key={foto.id} className="flex min-w-0 flex-col border border-border">
        <Imagem foto={naTela} descricao={descricao} aoTentar={() => void edicao.fotos.abrir([foto])} />
        {foto.vai && naTela?.recusa !== undefined ? (
          <p role="alert" className="border-l-3 border-status-warning bg-status-warning-soft p-2 text-sm">
            {textoDaFotoRecusada(naTela.recusa)}
          </p>
        ) : null}
        <label className="flex min-h-11 items-center gap-2 px-2 text-sm">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            aria-label={`Vai no relatório: ${descricao}`}
            checked={foto.vai}
            disabled={escrita === 'so_le'}
            onChange={(evento) => void edicao.escolherFoto(foto.id, evento.target.checked ? 'vai' : 'fica')}
          />
          {foto.vai ? 'Vai no relatório' : 'Fica só na Máxima'}
        </label>
      </li>
    );
  };
  return <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{item.fotos.map(cartao)}</ul>;
}
