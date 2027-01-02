import {
  avaliarMedidas,
  RESPOSTAS_DO_ROTEIRO,
  type PastoDaVisita,
  type PerguntaRespondida,
  type SituacaoDoItem,
} from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { CircleCheck, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { TextoLongo } from '../../comum';
import { medidasDigitadas, type RespostaEmEdicao } from '../dados/respostasEmEdicao.ts';
import { contar, SELO_DO_ITEM } from '../textos.ts';
import { MedidasDoItem } from './MedidasDoItem.tsx';

type Props = {
  readonly pergunta: PerguntaRespondida;
  readonly edicao: RespostaEmEdicao;
  readonly pastos: ReadonlyArray<PastoDaVisita>;
  readonly aoMudar: (mudanca: Partial<RespostaEmEdicao>) => void;
  readonly aoGerarAcao: (titulo: string) => void;
};

export type Foco = 'no_titulo' | 'onde_estava';

const ICONE: Readonly<Record<SituacaoDoItem, LucideIcon>> = {
  ok: CircleCheck,
  atencao: TriangleAlert,
  problema: CircleX,
};
const MARCADA: Readonly<Record<SituacaoDoItem, string>> = {
  ok: 'bg-success text-primary-foreground',
  atencao: 'bg-status-warning text-background',
  problema: 'bg-destructive text-destructive-foreground',
};

export function ItemFechado(
  props: Pick<Props, 'pergunta' | 'edicao'> & { readonly mudado: 'sim' | 'nao'; readonly aoAbrir: () => void },
) {
  const { situacao } = props.edicao;
  return (
    <button
      type="button"
      aria-expanded={false}
      onClick={props.aoAbrir}
      className={`flex min-h-12 w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 border px-3 py-2 text-left text-base ${situacao === null ? 'border-dashed border-input' : 'border-border bg-card'}`}
    >
      <span className="min-w-0 grow basis-40 break-words">{props.pergunta.pergunta}</span>
      {situacao === null ? (
        <span className="text-rotulo text-muted-foreground">a fazer</span>
      ) : (
        <SeloDeStatus {...SELO_DO_ITEM[situacao]} />
      )}
      {props.mudado === 'sim' ? <span className="text-rotulo text-muted-foreground">não salvo</span> : null}
    </button>
  );
}

function SituacaoDaPergunta({ pergunta, edicao, aoMudar }: Pick<Props, 'pergunta' | 'edicao' | 'aoMudar'>) {
  return (
    <div
      role="group"
      aria-label={`Resposta de ${pergunta.pergunta}`}
      className="grid grid-cols-3 divide-x-2 divide-foreground border-2 border-foreground"
    >
      {RESPOSTAS_DO_ROTEIRO.map((situacao) => {
        const Icone = ICONE[situacao];
        return (
          <button
            key={situacao}
            type="button"
            aria-pressed={edicao.situacao === situacao}
            onClick={() => {
              aoMudar({ situacao });
            }}
            className={`flex min-h-12 flex-col items-center justify-center px-1 text-base font-semibold ${edicao.situacao === situacao ? MARCADA[situacao] : 'bg-card text-foreground'}`}
          >
            <Icone aria-hidden size={18} />
            {SELO_DO_ITEM[situacao].palavra}
          </button>
        );
      })}
    </div>
  );
}

function FotosDoItem({ pergunta }: Pick<Props, 'pergunta'>) {
  const quantas = pergunta.resposta?.quantidadeDeFotos ?? 0;
  if (quantas > 0)
    return <p className="text-sm text-muted-foreground">{contar(quantas, 'foto', 'fotos')} pelo celular</p>;
  if (pergunta.fotoObrigatoria === 'nao') return null;
  return <p className="text-sm text-muted-foreground">Este item pede foto. Tire pelo celular.</p>;
}

function TituloDoItem({ texto, foco }: { readonly texto: string; readonly foco: Foco }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (foco === 'no_titulo') titulo.current?.focus();
  }, [foco]);
  return (
    <h4 ref={titulo} tabIndex={-1} className="font-body text-base leading-5 font-semibold break-words">
      {texto}
    </h4>
  );
}

export function ItemAberto(props: Props & { readonly foco: Foco }) {
  const { pergunta, edicao, aoMudar, aoGerarAcao } = props;
  const { sugestao } = avaliarMedidas(pergunta, medidasDigitadas(edicao));
  const comAtencao = edicao.situacao === 'atencao' || edicao.situacao === 'problema';
  return (
    <div className="flex flex-col gap-4 border-2 border-foreground bg-card p-3">
      <TituloDoItem texto={pergunta.pergunta} foco={props.foco} />
      <MedidasDoItem
        pergunta={pergunta}
        edicao={edicao}
        pastos={props.pastos}
        aoMedir={(medidas) => {
          aoMudar({ medidas });
        }}
      />
      <SituacaoDaPergunta pergunta={pergunta} edicao={edicao} aoMudar={aoMudar} />
      {sugestao !== null && !comAtencao ? (
        <Botao
          variante="secundario"
          className="h-12 w-full justify-center text-base"
          onClick={() => {
            aoMudar({ situacao: sugestao.situacao });
          }}
        >
          Fora do alvo: marcar Atenção
        </Botao>
      ) : null}
      <TextoLongo
        rotulo="O que você viu (opcional)"
        valor={edicao.observacao}
        linhas={2}
        aoMudar={(observacao) => {
          aoMudar({ observacao });
        }}
      />
      <FotosDoItem pergunta={pergunta} />
      {comAtencao || sugestao?.gerarAcao === true ? (
        <Botao
          variante="secundario"
          className="h-12 w-full justify-center text-base"
          onClick={() => {
            aoGerarAcao(pergunta.pergunta);
          }}
        >
          Gerar ação
        </Botao>
      ) : null}
    </div>
  );
}
