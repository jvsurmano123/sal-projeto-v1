import type { ComandoDaVisita, Visita } from '@central/dominio';
import { Abas } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, MotivoDaDecisao, useEnvio, Vazio } from '../../comum';
import type { VisitaAberta, VisitaComRelatorio } from '../dados/useVisitaAberta.ts';
import { MudarAgendamento } from './MudarAgendamento.tsx';
import type { EnviarNaVisita } from './PassosDaVisita.tsx';
import { ChegadaComRoteiro, PreparoDaVisita } from './PreparoDaVisita.tsx';
import { RelatorioMontadoDaVisita } from './relatorio/RelatorioMontadoDaVisita.tsx';
import { ParteDoRoteiro } from './ParteDoRoteiro.tsx';

export type ParteDaVisita = 'preparar' | 'roteiro' | 'relatorio';

type Props = {
  readonly aberta: VisitaComRelatorio;
  readonly fazenda: string;
  readonly inicial?: ParteDaVisita | undefined;
  readonly reler: () => Promise<VisitaAberta>;
};

const PARTES = [
  { id: 'preparar', rotulo: 'Preparar' },
  { id: 'roteiro', rotulo: 'Roteiro' },
  { id: 'relatorio', rotulo: 'Relatório' },
] as const;

const PARTE_DA_SITUACAO: Readonly<Record<Visita['situacao'], ParteDaVisita>> = {
  agendada: 'preparar',
  em_andamento: 'roteiro',
  concluida: 'relatorio',
  cancelada: 'preparar',
};

function useParte(situacao: Visita['situacao'], inicial: ParteDaVisita | undefined) {
  const [escolhida, setEscolhida] = useState(inicial === undefined ? null : { situacao, parte: inicial });
  return {
    parte: escolhida?.situacao === situacao ? escolhida.parte : PARTE_DA_SITUACAO[situacao],
    abrir: (id: string) => {
      const parte = PARTES.find((candidata) => candidata.id === id)?.id;
      if (parte !== undefined) setEscolhida({ situacao, parte });
    },
  };
}

function PartePreparar({ visita, aoEnviar }: { readonly visita: Visita; readonly aoEnviar: EnviarNaVisita }) {
  const [janela, setJanela] = useState<'fechada' | 'cancelar'>('fechada');
  return (
    <div className="flex flex-col gap-6">
      {visita.situacao === 'cancelada' ? <p className="text-sm">Motivo: {visita.motivo}</p> : null}
      <PreparoDaVisita id={visita.id} fazendaId={visita.fazendaId} />
      {visita.situacao === 'agendada' ? (
        <>
          <ChegadaComRoteiro visita={visita} aoEnviar={aoEnviar} />
          <MudarAgendamento
            visita={visita}
            aoEnviar={aoEnviar}
            aoCancelar={() => {
              setJanela('cancelar');
            }}
          />
        </>
      ) : null}
      {janela === 'cancelar' ? (
        <MotivoDaDecisao
          titulo="Cancelar visita"
          rotulo="Motivo"
          confirmar="Cancelar visita"
          situacao={{ tipo: 'parado' }}
          aoFechar={() => {
            setJanela('fechada');
          }}
          aoConfirmar={(motivo) => {
            setJanela('fechada');
            aoEnviar({ tipo: 'cancelar', motivo });
          }}
        />
      ) : null}
    </div>
  );
}

export function VisitaEmPartes({ aberta, fazenda, inicial, reler }: Props) {
  const { gestao } = useCasosDeUso();
  const { visita } = aberta;
  const { parte, abrir } = useParte(visita.situacao, inicial);
  const { situacao, enviar } = useEnvio(() => void reler());
  const aoEnviar = (comando: ComandoDaVisita) => {
    enviar(gestao.enviarVisita, { id: visita.id, comando });
  };
  return (
    <Abas rotulo="Partes da visita" abas={PARTES} ativa={parte} aoMudar={abrir}>
      <div className="flex flex-col gap-4 pt-6">
        <AvisoDoEnvio situacao={situacao} />
        {parte === 'preparar' ? <PartePreparar visita={visita} aoEnviar={aoEnviar} /> : null}
        {parte === 'roteiro' ? <ParteDoRoteiro aberta={aberta} aoEnviar={aoEnviar} reler={reler} /> : null}
        {parte === 'relatorio' && visita.situacao === 'concluida' ? (
          <RelatorioMontadoDaVisita aberta={aberta} fazenda={fazenda} reler={reler} />
        ) : null}
        {parte === 'relatorio' && visita.situacao !== 'concluida' ? (
          <Vazio titulo="Ainda não há relatório">Ele abre depois do check-out da visita.</Vazio>
        ) : null}
      </div>
    </Abas>
  );
}
