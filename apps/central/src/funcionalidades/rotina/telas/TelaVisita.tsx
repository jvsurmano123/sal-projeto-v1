import type { ComandoDaVisita, Visita } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, CAMINHOS_DA_MAXIMA, LinkComoBotao, MolduraDaPagina } from '../../casca';
import {
  AvisoDoEnvio,
  ConteudoDaLeitura,
  Entrada,
  MotivoDaDecisao,
  textoDoDia,
  useEnvio,
  useFazendasDaCarteira,
  Vazio,
} from '../../comum';
import { FormularioDaAcao } from '../componentes/FormularioDaAcao.tsx';
import { caminhoDaVisita } from '../componentes/LinhaDaVisita.tsx';
import { Chegada, Saida, type EnviarNaVisita } from '../componentes/PassosDaVisita.tsx';
import { RoteiroDaVisita } from '../componentes/RoteiroDaVisita.tsx';
import { useVisita } from '../dados/leituras.ts';
import { SELO_DA_VISITA } from '../textos.ts';

export const prancheta = 'T-104' as const;

export function MolduraDaVisita(props: {
  readonly titulo: string;
  readonly contexto?: 'relatorio';
  readonly children: (visita: Visita, aoGravar: () => void) => ReactNode;
}) {
  const { visitaId } = useParams();
  const leitura = useVisita(visitaId ?? '');
  const { nomeDaFazenda } = useFazendasDaCarteira();
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando a visita">
        {(visita) =>
          visita === null ? (
            <Vazio titulo="Visita não encontrada">Ela não existe ou não é da sua carteira.</Vazio>
          ) : (
            <>
              <CabecalhoDaPagina
                sobretitulo={
                  props.contexto === 'relatorio'
                    ? `${nomeDaFazenda(visita.fazendaId)} › visita de ${textoDoDia(visita.dia).slice(0, 5)}`
                    : nomeDaFazenda(visita.fazendaId)
                }
                titulo={props.titulo}
              >
                {`${visita.objetivo} · ${textoDoDia(visita.dia)} às ${visita.hora.slice(0, 5)}`}
              </CabecalhoDaPagina>
              <div>
                <SeloDeStatus {...SELO_DA_VISITA[visita.situacao]} />
              </div>
              {props.children(visita, leitura.atualizar)}
            </>
          )
        }
      </ConteudoDaLeitura>
      <LinkComoBotao para={CAMINHOS_DA_MAXIMA.agenda}>Voltar à agenda</LinkComoBotao>
    </MolduraDaPagina>
  );
}

function MudarAgendamento(props: {
  readonly visita: Visita;
  readonly aoEnviar: EnviarNaVisita;
  readonly aoCancelar: () => void;
}) {
  const [dia, setDia] = useState(props.visita.dia);
  const [hora, setHora] = useState(props.visita.hora.slice(0, 5));
  return (
    <div className="flex max-w-[560px] flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Entrada rotulo="Dia" type="date" valor={dia} aoMudar={setDia} />
        <Entrada rotulo="Hora" type="time" valor={hora} aoMudar={setHora} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Botao
          variante="secundario"
          onClick={() => {
            props.aoEnviar({ tipo: 'remarcar', dia, hora });
          }}
        >
          Remarcar
        </Botao>
        <Botao variante="texto" onClick={props.aoCancelar}>
          Cancelar visita
        </Botao>
      </div>
    </div>
  );
}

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

function PainelDaVisita({ visita, aoGravar }: { readonly visita: Visita; readonly aoGravar: () => void }) {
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

export function TelaVisita() {
  return (
    <MolduraDaVisita titulo="Visita">
      {(visita, aoGravar) => <PainelDaVisita visita={visita} aoGravar={aoGravar} />}
    </MolduraDaVisita>
  );
}
