import type { AcaoDoCampo } from '@central/dominio';
import { BotaoDeCampo, cn } from '@central/ui';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { SeloDaRotina } from '../compartilhado/SeloDaRotina.tsx';
import { useLancar } from '../compartilhado/useLancar.ts';
import { prazoCurto, urgenciaDaAcao, type Urgencia } from './classificar.ts';
import { ComentariosDaAcao } from './ComentariosDaAcao.tsx';
import { EscritorDeComentario } from './EscritorDeComentario.tsx';

const FAIXA: Readonly<Record<Urgencia, string>> = {
  atrasada: 'border-l-status-danger',
  vence_em_3_dias: 'border-l-status-warning',
  aberta: 'border-l-border',
};

function SeloDaUrgencia({ urgencia }: { readonly urgencia: Urgencia }) {
  if (urgencia === 'atrasada') return <SeloDaRotina tom="danger" palavra="Atrasada" />;
  if (urgencia === 'vence_em_3_dias') return <SeloDaRotina tom="warning" palavra="Vence em 3 dias" />;
  return null;
}

export function CartaoDeAcao({ acao }: { readonly acao: AcaoDoCampo }) {
  const { campo } = useFazendaNoCampo();
  const feita = useLancar();
  const [escrevendo, setEscrevendo] = useState(false);
  const urgencia = urgenciaDaAcao(acao, campo.hoje);
  const detalhes = [`Prazo ${prazoCurto(acao.prazo)}`, `prioridade ${acao.prioridade}`, acao.area, acao.origem].join(
    ' · ',
  );
  return (
    <li className={cn('flex flex-col gap-3 border-2 border-l-4 border-border bg-card p-3', FAIXA[urgencia])}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg leading-6 font-semibold">{acao.titulo}</h2>
        <SeloDaUrgencia urgencia={urgencia} />
      </div>
      <p className="text-base leading-6">{detalhes}</p>
      {acao.detalhe === null ? null : <p className="text-base leading-6">{acao.detalhe}</p>}
      <ComentariosDaAcao acaoId={acao.id} />
      {escrevendo ? <EscritorDeComentario acaoId={acao.id} titulo={acao.titulo} /> : null}
      <div className="flex gap-2">
        <BotaoDeCampo
          aria-label={`Marcar feita: ${acao.titulo}`}
          carregando={feita.estado.tipo === 'salvando'}
          className="min-w-0 flex-1"
          onClick={() => {
            void feita.enviar({ tipo: 'acao_feita', payload: { acaoId: acao.id, observacao: null } });
          }}
        >
          <Check aria-hidden="true" size={24} strokeWidth={2.5} />
          Marcar feita
        </BotaoDeCampo>
        <button
          type="button"
          aria-expanded={escrevendo}
          onClick={() => {
            setEscrevendo(!escrevendo);
          }}
          className="min-h-18 shrink-0 border-2 border-foreground bg-card px-4 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:bg-secondary"
        >
          Comentar
        </button>
      </div>
      <AvisoDeErro estado={feita.estado} />
    </li>
  );
}
