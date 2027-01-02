import type { ItemDoRoteiroDeVisita } from '@central/dominio';
import { BOTAO_SECUNDARIO } from './classesDaVisita.ts';
import { sugestaoDoItem, type RascunhoDoItem } from './rascunhoDoItem.ts';

type Props = {
  readonly item: ItemDoRoteiroDeVisita;
  readonly rascunho: RascunhoDoItem;
  readonly aoAceitar: () => void;
};

export function SugestaoDoItem({ item, rascunho, aoAceitar }: Props) {
  const sugestao = sugestaoDoItem(item, rascunho);
  if (sugestao === null || (!sugestao.marcarAtencao && !sugestao.gerarAcao)) return null;
  const partes = [
    ...(sugestao.marcarAtencao ? ['marcar Atenção'] : []),
    ...(sugestao.gerarAcao ? ['gerar uma ação'] : []),
  ];
  return (
    <section
      aria-label="Sugestão"
      className="flex flex-col gap-3 border-l-3 border-status-warning bg-status-warning-soft p-3"
    >
      <p className="text-base leading-6">{`Fora do alvo. Sugestão: ${partes.join(' e ')}. Você decide.`}</p>
      {sugestao.marcarAtencao ? (
        <button type="button" onClick={aoAceitar} className={BOTAO_SECUNDARIO}>
          Marcar Atenção
        </button>
      ) : null}
    </section>
  );
}
