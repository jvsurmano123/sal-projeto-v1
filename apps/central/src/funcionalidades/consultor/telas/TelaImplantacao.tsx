import { Botao } from '@central/ui';
import { useState } from 'react';
import { useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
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
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { ImplantacaoDaFazenda, LoteDaImplantacao, PastoDaImplantacao } from '../tipos.ts';

export const prancheta = 'T-121' as const;

type Aviso = (mensagem: string) => void;

function resumoDaEtapa(implantacao: ImplantacaoDaFazenda, etapa: number): ReadonlyArray<string> {
  if (etapa === 0) return [`Fazenda: ${implantacao.fazenda}`, `${String(implantacao.retiros.length)} retiros`];
  if (etapa === 4) return implantacao.pastos.map((pasto) => `${pasto.nome}: cocho a cadastrar`);
  if (etapa === 5) return ['Estoque inicial é opcional.', 'Pulado: saldo inicial desconhecido.'];
  return implantacao.convidados;
}

function novoLote(posicao: number, implantacao: ImplantacaoDaFazenda): LoteDaImplantacao {
  return { id: `novo-${String(posicao)}`, nome: '', cabecas: 0, pasto: '', categoria: implantacao.categorias[0] ?? '' };
}

function EtapaDosLotesComEstado(props: { readonly implantacao: ImplantacaoDaFazenda; readonly avisar: Aviso }) {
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
          setLotes((atual) => [...atual, novoLote(atual.length, implantacao)]);
        }}
      />
      <div>
        <Botao
          variante="secundario"
          onClick={() => {
            props.avisar('Os lotes não foram salvos.');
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
}) {
  const { etapa, implantacao } = props;
  const [retiros, setRetiros] = useState(implantacao.retiros);
  const [pastos, setPastos] = useState<ReadonlyArray<PastoDaImplantacao>>(implantacao.pastos);
  if (etapa === 1)
    return (
      <EtapaDosRetiros
        retiros={retiros}
        aoAdicionar={(nome) => {
          setRetiros((atual) => [...atual, nome]);
        }}
      />
    );
  if (etapa === 2) {
    return (
      <EtapaDosPastos
        pastos={pastos}
        retiros={retiros}
        avisar={props.avisar}
        aoMudar={(id, parte) => {
          setPastos((atual) => atual.map((pasto) => (pasto.id === id ? { ...pasto, ...parte } : pasto)));
        }}
      />
    );
  }
  if (etapa === 3) return <EtapaDosLotesComEstado implantacao={implantacao} avisar={props.avisar} />;
  if (etapa === 7) return <EtapaDeAbrir implantacao={implantacao} avisar={props.avisar} />;
  return <EtapaDeResumo linhas={resumoDaEtapa(implantacao, etapa)} />;
}

function CorpoDaImplantacao({ implantacao }: { readonly implantacao: ImplantacaoDaFazenda }) {
  const [etapa, setEtapa] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <EtapasDoAssistente etapas={NOMES_DAS_ETAPAS} atual={etapa} />
      <EtapaAtual etapa={etapa} implantacao={implantacao} avisar={setAviso} />
      <AvisoDeExemplo mensagem={aviso} />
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
  const { fazendaId } = useParams();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerImplantacao}
      sobretitulo={`Implantação · ${fazendaId ?? ''}`}
      titulo="Implantação"
      descricao="Assistente em etapas. Funciona sem sinal e pode ser retomado."
    >
      {(implantacao) => <CorpoDaImplantacao implantacao={implantacao} />}
    </TelaDeExemplo>
  );
}
