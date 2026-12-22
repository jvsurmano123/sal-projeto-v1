import type { AcaoNoPreparo } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { useState } from 'react';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { AvisoDeErro } from '../rotina/compartilhado/AvisoDeErro.tsx';
import { CaixaDeTextoLongo } from '../rotina/compartilhado/CaixaDeTextoLongo.tsx';
import { useLancar } from '../rotina/compartilhado/useLancar.ts';
import { BOTAO_SECUNDARIO } from './classesDaVisita.ts';

type Props = { readonly acao: Pick<AcaoNoPreparo, 'id' | 'titulo'>; readonly visitaId: string | null };

function ReabrirAcao({ acao, visitaId }: Props) {
  const { agora } = useCasosDoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const [motivo, setMotivo] = useState('');
  const falta = motivo.trim() === '' ? 'Escreva o motivo' : faltaEncurtar(motivo);
  return (
    <div className="flex flex-col gap-3">
      <CaixaDeTextoLongo
        rotulo="Por que reabrir?"
        valor={motivo}
        aoMudar={(texto) => {
          reiniciar();
          setMotivo(texto);
        }}
      />
      <BotaoDeCampo
        onClick={() => {
          const em = new Date(agora()).toISOString();
          void enviar({
            tipo: 'acao_reaberta',
            payload: { acaoId: acao.id, visitaId, motivo: motivo.trim(), em },
          });
        }}
        {...(falta === undefined ? { 'aria-label': `Reabrir ação: ${acao.titulo}` } : { oQueFalta: falta })}
        {...(estado.tipo === 'salvando' ? { carregando: true } : {})}
      >
        Reabrir ação
      </BotaoDeCampo>
      <AvisoDeErro estado={estado} />
    </div>
  );
}

export function DecisaoDaAcao({ acao, visitaId }: Props) {
  const { agora } = useCasosDoCampo();
  const { estado, enviar } = useLancar();
  const [reabrindo, setReabrindo] = useState<'sim' | 'nao'>('nao');
  return (
    <div className="flex flex-col gap-3">
      <BotaoDeCampo
        aria-label={`Está feito: validar ${acao.titulo}`}
        onClick={() => {
          const em = new Date(agora()).toISOString();
          void enviar({ tipo: 'acao_validada', payload: { acaoId: acao.id, visitaId, em } });
        }}
        {...(estado.tipo === 'salvando' ? { carregando: true } : {})}
      >
        Está feito: validar
      </BotaoDeCampo>
      <AvisoDeErro estado={estado} />
      <button
        type="button"
        aria-expanded={reabrindo === 'sim'}
        aria-label={`Não está: reabrir ${acao.titulo}`}
        onClick={() => {
          setReabrindo(reabrindo === 'sim' ? 'nao' : 'sim');
        }}
        className={BOTAO_SECUNDARIO}
      >
        Não está: reabrir
      </button>
      {reabrindo === 'sim' ? <ReabrirAcao acao={acao} visitaId={visitaId} /> : null}
    </div>
  );
}
