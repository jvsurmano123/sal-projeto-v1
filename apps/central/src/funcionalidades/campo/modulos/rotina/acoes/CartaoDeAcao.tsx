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

type Props = {
  readonly acao: AcaoDoCampo;
  readonly aberta: boolean;
  readonly aoAlternar: () => void;
};

export function CartaoDeAcao({ acao, aberta, aoAlternar }: Props) {
  const { campo } = useFazendaNoCampo();
  const feita = useLancar();
  const [escrevendo, setEscrevendo] = useState(false);
  const urgencia = urgenciaDaAcao(acao, campo.hoje);
  const detalhes = [`Prazo ${prazoCurto(acao.prazo)}`, `prioridade ${acao.prioridade}`, acao.area, acao.origem].join(
    ' · ',
  );
  return (
    <li className={cn('flex flex-col gap-2 border-l-3 bg-card p-3.5', FAIXA[urgencia])}>
      <button
        type="button"
        aria-expanded={aberta}
        onClick={aoAlternar}
        className="flex flex-col gap-2 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <span className="flex items-start justify-between gap-2">
          <span className="text-base leading-5 font-semibold">{acao.titulo}</span>
          <SeloDaUrgencia urgencia={urgencia} />
        </span>
        <span className="text-base leading-5">{detalhes}</span>
      </button>
      {aberta ? (
        <>
          {acao.detalhe === null ? null : <p className="text-base leading-5">{acao.detalhe}</p>}
          <ComentariosDaAcao acaoId={acao.id} />
          {escrevendo ? <EscritorDeComentario acaoId={acao.id} titulo={acao.titulo} /> : null}
          <div className="flex gap-2">
            <BotaoDeCampo
              aria-label={`Marcar feita: ${acao.titulo}`}
              carregando={feita.estado.tipo === 'salvando'}
              className="h-13 min-w-0 flex-1 text-base"
              onClick={() => {
                void feita.enviar({ tipo: 'acao_feita', payload: { acaoId: acao.id, observacao: null } });
              }}
            >
              <Check aria-hidden="true" size={18} strokeWidth={2.5} />
              Marcar feita
            </BotaoDeCampo>
            <button
              type="button"
              aria-expanded={escrevendo}
              onClick={() => {
                setEscrevendo(!escrevendo);
              }}
              className="h-13 w-28 shrink-0 border-2 border-input bg-card text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:bg-secondary"
            >
              Comentar
            </button>
          </div>
          <AvisoDeErro estado={feita.estado} />
        </>
      ) : null}
    </li>
  );
}
