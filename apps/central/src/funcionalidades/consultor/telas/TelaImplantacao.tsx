import { Botao } from '@central/ui';
import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import {
  EtapaDeResumo,
  EtapaDosPastos,
  EtapaDosRetiros,
  NOMES_DAS_ETAPAS,
} from '../componentes/EtapasDaImplantacao.tsx';
import { EtapasDoAssistente } from '../componentes/EtapasDoAssistente.tsx';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { ImplantacaoDaFazenda, OpcaoComId, PastoDaImplantacao } from '../tipos.ts';
import {
  EtapaDeAbrirComEstado,
  EtapaDosLotesComEstado,
  EtapaDosUsuariosComEstado,
  EtapaOpcional,
} from './EtapasDaImplantacaoComEstado.tsx';
import { useComandosDaImplantacao } from './useComandosDaImplantacao.ts';

export const prancheta = 'T-121' as const;

type Aviso = (mensagem: string) => void;
type Comandos = ReturnType<typeof useComandosDaImplantacao>;

function linhasDaFazenda(implantacao: ImplantacaoDaFazenda, retiros: number): ReadonlyArray<string> {
  return [`Fazenda: ${implantacao.fazenda}`, `Fuso: ${implantacao.fuso}`, `${String(retiros)} retiros`];
}

function EtapaAtual(props: {
  readonly etapa: number;
  readonly implantacao: ImplantacaoDaFazenda;
  readonly avisar: Aviso;
  readonly comandos: Comandos;
  readonly atualizar: () => void;
}) {
  const { etapa, implantacao, comandos } = props;
  const [retiros, setRetiros] = useState<ReadonlyArray<OpcaoComId>>(implantacao.retiros);
  const [pastos, setPastos] = useState<ReadonlyArray<PastoDaImplantacao>>(implantacao.pastos);
  if (etapa === 0) return <EtapaDeResumo linhas={linhasDaFazenda(implantacao, retiros.length)} />;
  if (etapa === 1)
    return (
      <EtapaDosRetiros
        retiros={retiros}
        aoAdicionar={(nome) => {
          void comandos.adicionarRetiro(nome).then((retiro) => {
            if (retiro !== null) setRetiros((atual) => [...atual, retiro]);
          });
        }}
      />
    );
  if (etapa === 2) {
    return (
      <EtapaDosPastos
        implantacao={implantacao}
        pastos={pastos}
        retiros={retiros}
        avisar={props.avisar}
        aoImportar={props.atualizar}
        aoAdicionar={(pasto) => {
          void comandos.adicionarPasto(pasto).then((novo) => {
            if (novo !== null) setPastos((atual) => [...atual, novo]);
          });
        }}
        aoMudar={(id, parte) => {
          setPastos((atual) => atual.map((pasto) => (pasto.id === id ? { ...pasto, ...parte } : pasto)));
        }}
      />
    );
  }
  if (etapa === 3) return <EtapaDosLotesComEstado implantacao={{ ...implantacao, pastos }} comandos={comandos} />;
  if (etapa === 4 || etapa === 5) {
    return <EtapaOpcional etapa={etapa === 4 ? 'cochos' : 'estoque'} implantacao={implantacao} comandos={comandos} />;
  }
  if (etapa === 6) return <EtapaDosUsuariosComEstado implantacao={implantacao} comandos={comandos} />;
  return <EtapaDeAbrirComEstado implantacao={implantacao} comandos={comandos} />;
}

function CorpoDaImplantacao(props: { readonly implantacao: ImplantacaoDaFazenda; readonly atualizar: () => void }) {
  const { implantacao } = props;
  const [etapa, setEtapa] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const comandos = useComandosDaImplantacao({ implantacao, avisar: setAviso, atualizar: props.atualizar });
  return (
    <>
      <EtapasDoAssistente etapas={NOMES_DAS_ETAPAS} atual={etapa} />
      <EtapaAtual
        key={`${String(implantacao.retiros.length)}:${String(implantacao.pastos.length)}`}
        etapa={etapa}
        implantacao={implantacao}
        avisar={setAviso}
        comandos={comandos}
        atualizar={props.atualizar}
      />
      <AvisoDeExemplo mensagem={aviso} origem={implantacao.origem} />
      <AvisoDoEnvio situacao={comandos.situacao} />
      <div className="flex flex-wrap gap-3">
        {etapa > 0 ? (
          <Botao
            variante="secundario"
            onClick={() => {
              setEtapa(etapa - 1);
            }}
          >
            Voltar
          </Botao>
        ) : null}
        {etapa < NOMES_DAS_ETAPAS.length - 1 ? (
          <Botao
            onClick={() => {
              setEtapa(etapa + 1);
            }}
          >
            Avançar
          </Botao>
        ) : null}
      </div>
    </>
  );
}

export function TelaImplantacao() {
  const { exemplos } = useCasosDeUso();
  const { fazendaId = '' } = useParams();
  const { lerImplantacao } = exemplos.consultor;
  const ler = useCallback(() => lerImplantacao(fazendaId), [lerImplantacao, fazendaId]);
  return (
    <TelaDeExemplo
      ler={ler}
      origemDe={origemDosDados}
      sobretitulo="Carteira › Implantação"
      titulo="Assistente de implantação"
      descricao="Cada etapa salva sozinha · dá para parar e voltar depois."
    >
      {(implantacao, atualizar) => <CorpoDaImplantacao implantacao={implantacao} atualizar={atualizar} />}
    </TelaDeExemplo>
  );
}
