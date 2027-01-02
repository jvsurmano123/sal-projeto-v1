import type { ComandoDaVisita, Visita } from '@central/dominio';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { LinkComoBotao } from '../../casca';
import { AvisoDoEnvio, MotivoDaDecisao, useEnvio } from '../../comum';
import { FormularioDaAcao } from './FormularioDaAcao.tsx';
import { caminhoDaVisita } from './LinhaDaVisita.tsx';
import { MudarAgendamento } from './MudarAgendamento.tsx';
import { Chegada, Saida, type EnviarNaVisita } from './PassosDaVisita.tsx';
import { RoteiroDaVisita } from './RoteiroDaVisita.tsx';

type Janela = { readonly tipo: 'cancelar' } | { readonly tipo: 'acao'; readonly titulo: string };

function EtapaDaVisita(props: {
  readonly visita: Visita;
  readonly aoEnviar: EnviarNaVisita;
  readonly aoAbrir: (janela: Janela) => void;
}) {
  const { visita, aoEnviar, aoAbrir } = props;
  switch (visita.situacao) {
    case 'agendada':
      return (
        <>
          <Chegada visita={visita} aoEnviar={aoEnviar} />
          <MudarAgendamento
            visita={visita}
            aoEnviar={aoEnviar}
            aoCancelar={() => {
              aoAbrir({ tipo: 'cancelar' });
            }}
          />
        </>
      );
    case 'em_andamento':
      return (
        <>
          <RoteiroDaVisita
            key={visita.versao}
            visita={visita}
            aoEnviar={aoEnviar}
            aoGerarAcao={(titulo) => {
              aoAbrir({ tipo: 'acao', titulo });
            }}
          />
          <Saida visita={visita} aoEnviar={aoEnviar} />
        </>
      );
    case 'concluida':
      return <LinkComoBotao para={`${caminhoDaVisita(visita.id)}/relatorio`}>Abrir relatório</LinkComoBotao>;
    case 'cancelada':
      return <p className="text-sm">Motivo: {visita.motivo}</p>;
  }
}

export function VisitaNoServidorAntigo({
  visita,
  aoGravar,
}: {
  readonly visita: Visita;
  readonly aoGravar: () => void;
}) {
  const { gestao } = useCasosDeUso();
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => {
    setJanela(null);
  };
  const { situacao, enviar } = useEnvio(() => {
    fechar();
    aoGravar();
  });
  const aoEnviar = (comando: ComandoDaVisita) => {
    enviar(gestao.enviarVisita, { id: visita.id, comando });
  };
  return (
    <>
      <AvisoDoEnvio situacao={situacao} />
      <EtapaDaVisita visita={visita} aoEnviar={aoEnviar} aoAbrir={setJanela} />
      {janela?.tipo === 'cancelar' ? (
        <MotivoDaDecisao
          titulo="Cancelar visita"
          rotulo="Motivo"
          confirmar="Cancelar visita"
          situacao={situacao}
          aoFechar={fechar}
          aoConfirmar={(motivo) => {
            aoEnviar({ tipo: 'cancelar', motivo });
          }}
        />
      ) : null}
      {janela?.tipo === 'acao' ? (
        <FormularioDaAcao
          origem={{ origem: 'visita', origemId: visita.id, titulo: janela.titulo, fazendaId: visita.fazendaId }}
          aoFechar={fechar}
          aoGravar={fechar}
        />
      ) : null}
    </>
  );
}
