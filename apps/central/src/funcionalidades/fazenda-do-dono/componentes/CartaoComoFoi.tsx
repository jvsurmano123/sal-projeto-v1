import { Botao } from '@central/ui';
import { MessageSquareHeart } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeFalha, useLeitura } from '../../comum';
import type { EventoParaAvaliar } from '../portas.ts';
import { AvisoDaNota, EscalaRapida, useNotaRapida } from './NotaRapida.tsx';
import { usePermissoes } from './TelaDaFazenda.tsx';

const NOME_DO_EVENTO: Readonly<Record<EventoParaAvaliar['tipo'], string>> = {
  visita: 'Visita',
  entrega: 'Entrega',
};

function PerguntaDoEvento(props: {
  readonly evento: EventoParaAvaliar;
  readonly fazendaId: string;
  readonly aoConcluir: (eventoId: string, nota: number | null) => void;
}) {
  const { evento } = props;
  const { situacao, responder } = useNotaRapida(
    { fazendaId: props.fazendaId, eventoTipo: evento.tipo, eventoId: evento.eventoId },
    (nota) => {
      props.aoConcluir(evento.eventoId, nota);
    },
  );
  const ocupada = situacao.tipo === 'enviando' ? 'sim' : 'nao';
  return (
    <section aria-label="Como foi?" className="flex flex-col gap-3 border border-border bg-card p-5">
      <p className="flex items-center gap-1.5 text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        <MessageSquareHeart aria-hidden="true" className="size-4 text-primary" />
        Como foi?
      </p>
      <p className="text-[15px] leading-[22px] text-foreground">
        <span className="font-semibold">{`${NOME_DO_EVENTO[evento.tipo]}: ${evento.titulo}`}</span>
        {` · ${evento.quando}`}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <EscalaRapida titulo={evento.titulo} ocupada={ocupada} aoNotar={responder} />
        <Botao
          variante="texto"
          disabled={ocupada === 'sim'}
          onClick={() => {
            responder(null);
          }}
        >
          Agora não
        </Botao>
      </div>
      <AvisoDaNota situacao={situacao} />
      <p className="text-xs leading-4 text-muted-foreground">De 1 a 5. Só a gestão da Máxima vê a sua nota.</p>
    </section>
  );
}

function Agradecimento({ nota }: { readonly nota: number | null }) {
  if (nota === null) return null;
  return (
    <p role="status" className="text-sm leading-5 font-medium text-foreground">
      Obrigado! A sua nota foi para a gestão da Máxima.
    </p>
  );
}

function PerguntasPendentes({ fazendaId }: { readonly fazendaId: string }) {
  const { exemplos } = useCasosDeUso();
  const { lerEventosParaAvaliar } = exemplos.fazenda;
  const ler = useCallback(() => lerEventosParaAvaliar(fazendaId), [lerEventosParaAvaliar, fazendaId]);
  const { situacao, atualizar } = useLeitura(ler);
  const [concluidos, setConcluidos] = useState<ReadonlyArray<string>>([]);
  const [ultimaNota, setUltimaNota] = useState<number | null>(null);
  if (situacao.tipo === 'carregando') return null;
  if (situacao.tipo === 'falhou') {
    if (situacao.erro.codigo === 'indisponivel') return null;
    return <AvisoDeFalha erro={situacao.erro} aoTentar={atualizar} />;
  }
  const proximo = situacao.valor.conteudo.find((evento) => !concluidos.includes(evento.eventoId));
  if (proximo === undefined) return <Agradecimento nota={ultimaNota} />;
  return (
    <PerguntaDoEvento
      key={proximo.eventoId}
      evento={proximo}
      fazendaId={fazendaId}
      aoConcluir={(eventoId, nota) => {
        setConcluidos((anteriores) => [...anteriores, eventoId]);
        setUltimaNota(nota);
      }}
    />
  );
}

export function CartaoComoFoi() {
  const { fazenda, avalia } = usePermissoes();
  return avalia ? <PerguntasPendentes fazendaId={fazenda.fazendaId} /> : null;
}
