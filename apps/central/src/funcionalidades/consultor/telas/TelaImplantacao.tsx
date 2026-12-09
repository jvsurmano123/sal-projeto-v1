import { Botao } from '@central/ui';
import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import {
  EtapaDeAbrir,
  EtapaDeResumo,
  EtapaDosLotes,
  EtapaDosPastos,
  EtapaDosRetiros,
  NOMES_DAS_ETAPAS,
} from '../componentes/EtapasDaImplantacao.tsx';
import { EtapasDoAssistente } from '../componentes/EtapasDoAssistente.tsx';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { ImplantacaoDaFazenda, LoteDaImplantacao, OpcaoComId, PastoDaImplantacao } from '../tipos.ts';
import { useComandosDaImplantacao } from './useComandosDaImplantacao.ts';

export const prancheta = 'T-121' as const;

type Aviso = (mensagem: string) => void;
type Comandos = ReturnType<typeof useComandosDaImplantacao>;

function resumoDaEtapa(implantacao: ImplantacaoDaFazenda, etapa: number): ReadonlyArray<string> {
  if (etapa === 0) return [`Fazenda: ${implantacao.fazenda}`, `${String(implantacao.retiros.length)} retiros`];
  if (etapa === 4) return implantacao.pastos.map((pasto) => `${pasto.nome}: cocho a cadastrar`);
  if (etapa === 5) return ['Estoque inicial é opcional.', 'Pulado: saldo inicial desconhecido.'];
  return implantacao.convidados;
}

function novoLote(id: string, implantacao: ImplantacaoDaFazenda): LoteDaImplantacao {
  return { id, nome: '', cabecas: 0, pasto: '', categoria: implantacao.categorias[0]?.id ?? '' };
}

function EtapaDosLotesComEstado(props: { readonly implantacao: ImplantacaoDaFazenda; readonly comandos: Comandos }) {
  const { implantacao } = props;
  const [lotes, setLotes] = useState<ReadonlyArray<LoteDaImplantacao>>(implantacao.lotes);
  return (
    <>
      <EtapaDosLotes
        lotes={lotes}
        implantacao={implantacao}
        aoMudar={(id, parte) => {
          setLotes((atual) => atual.map((lote) => (lote.id === id ? { ...lote, ...parte } : lote)));
        }}
        aoRemover={(id) => {
          setLotes((atual) => atual.filter((lote) => lote.id !== id));
        }}
        aoAdicionar={() => {
          setLotes((atual) => [...atual, novoLote(props.comandos.novoId(), implantacao)]);
        }}
      />
      <div>
        <Botao
          variante="secundario"
          onClick={() => {
            void props.comandos.salvarLotes(lotes);
          }}
        >
          Salvar todos os lotes ({lotes.length})
        </Botao>
      </div>
    </>
  );
}

function EtapaAtual(props: {
  readonly etapa: number;
  readonly implantacao: ImplantacaoDaFazenda;
  readonly avisar: Aviso;
  readonly comandos: Comandos;
}) {
  const { etapa, implantacao, comandos } = props;
  const [retiros, setRetiros] = useState<ReadonlyArray<OpcaoComId>>(implantacao.retiros);
  const [pastos, setPastos] = useState<ReadonlyArray<PastoDaImplantacao>>(implantacao.pastos);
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
        pastos={pastos}
        retiros={retiros}
        avisar={props.avisar}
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
  if (etapa === 7) return <EtapaDeAbrir implantacao={implantacao} avisar={props.avisar} />;
  return <EtapaDeResumo linhas={resumoDaEtapa(implantacao, etapa)} />;
}

function CorpoDaImplantacao(props: { readonly implantacao: ImplantacaoDaFazenda; readonly atualizar: () => void }) {
  const { implantacao } = props;
  const [etapa, setEtapa] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const comandos = useComandosDaImplantacao({ implantacao, avisar: setAviso, atualizar: props.atualizar });
  return (
    <>
      <EtapasDoAssistente etapas={NOMES_DAS_ETAPAS} atual={etapa} />
      <EtapaAtual etapa={etapa} implantacao={implantacao} avisar={setAviso} comandos={comandos} />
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
