import type { AcaoDaVisita, ItemDoRoteiroDeVisita } from '@central/dominio';
import { useState } from 'react';
import { diaCurto } from '../../componentes/formatos.ts';
import { useChavesDosRascunhos } from '../../dados/rascunhosDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { BOTAO_SECUNDARIO } from './classesDaVisita.ts';
import { GerarAcao } from './GerarAcao.tsx';
import { chaveDaParte } from './naoSalvos.ts';

type Props = {
  readonly visitaId: string;
  readonly item: ItemDoRoteiroDeVisita;
  readonly acoes: ReadonlyArray<AcaoDaVisita>;
};

export function AcoesDoItem({ visitaId, item, acoes }: Props) {
  const { campo } = useFazendaNoCampo();
  const [gerando, setGerando] = useState<'sim' | 'nao'>('nao');
  const comecada = useChavesDosRascunhos().includes(chaveDaParte(visitaId, item.id, 'acao'));
  const nome = (id: string) => campo.foto.consultor?.pessoas.find(({ usuarioId }) => usuarioId === id)?.nome ?? '';
  return (
    <div className="flex flex-col gap-3">
      {acoes.map((acao) => (
        <div key={acao.acaoId} className="flex flex-col gap-1 border border-status-ok bg-status-ok-soft p-3">
          <p className="flex items-center justify-between text-base font-semibold text-status-ok">
            Ação criada
            <span className="rounded-[3px] bg-secondary px-2 py-0.5 text-sm text-foreground">Na fila</span>
          </p>
          <p className="text-base leading-6">{acao.titulo}</p>
          <p className="text-base leading-6">{`${nome(acao.responsavelId)} · até ${diaCurto(acao.prazo)}`}</p>
        </div>
      ))}
      {gerando === 'sim' || comecada ? (
        <GerarAcao
          visitaId={visitaId}
          item={item}
          aoGerar={() => {
            setGerando('nao');
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setGerando('sim');
          }}
          className={BOTAO_SECUNDARIO}
        >
          Gerar ação
        </button>
      )}
    </div>
  );
}
