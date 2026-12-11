import { Botao } from '@central/ui';
import { useCallback, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { EtapaDosCochos } from '../componentes/EtapaDosCochos.tsx';
import {
  EtapaDeResumo,
  EtapaDoEstoque,
  EtapaDosLotes,
  EtapaDosPastos,
  EtapaDosRetiros,
  NOMES_DAS_ETAPAS,
} from '../componentes/EtapasDaImplantacao.tsx';
import { EtapaDeAbrir, EtapaDosUsuarios, type CodigoDoDono } from '../componentes/EtapasDoDonoEDaAbertura.tsx';
import { EtapasDoAssistente } from '../componentes/EtapasDoAssistente.tsx';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type {
  ImplantacaoDaFazenda,
  LinhaDaComposicaoNaImplantacao,
  LoteDaImplantacao,
  OpcaoComId,
  PastoDaImplantacao,
} from '../tipos.ts';
import { useComandosDaImplantacao } from './useComandosDaImplantacao.ts';

export const prancheta = 'T-121' as const;

type Aviso = (mensagem: string) => void;
type Comandos = ReturnType<typeof useComandosDaImplantacao>;

function novaLinha(id: string, implantacao: ImplantacaoDaFazenda): LinhaDaComposicaoNaImplantacao {
  return { id, categoria: implantacao.categorias[0]?.id ?? '', cabecas: 0, era: '', eraEstimada: true, raca: '' };
}

function novoLote(id: string, linhaId: string, implantacao: ImplantacaoDaFazenda): LoteDaImplantacao {
  return { id, nome: '', pasto: '', composicao: [novaLinha(linhaId, implantacao)] };
}

function mudarLinha(
  lote: LoteDaImplantacao,
  linhaId: string,
  parte: Partial<LinhaDaComposicaoNaImplantacao>,
): LoteDaImplantacao {
  return {
    ...lote,
    composicao: lote.composicao.map((linha) => (linha.id === linhaId ? { ...linha, ...parte } : linha)),
  };
}

function EtapaDosLotesComEstado(props: { readonly implantacao: ImplantacaoDaFazenda; readonly comandos: Comandos }) {
  const { implantacao, comandos } = props;
  const [lotes, setLotes] = useState<ReadonlyArray<LoteDaImplantacao>>(implantacao.lotes);
  const linhasCriadas = useRef(0);
  const idDaLinha = () => {
    linhasCriadas.current += 1;
    return `linha-nova-${String(linhasCriadas.current)}`;
  };
  const trocar = (id: string, mudar: (lote: LoteDaImplantacao) => LoteDaImplantacao) => {
    setLotes((atual) => atual.map((lote) => (lote.id === id ? mudar(lote) : lote)));
  };
  return (
    <>
      <EtapaDosLotes
        lotes={lotes}
        implantacao={implantacao}
        aoMudar={(id, parte) => {
          trocar(id, (lote) => ({ ...lote, ...parte }));
        }}
        aoMudarLinha={(loteId, linhaId, parte) => {
          trocar(loteId, (lote) => mudarLinha(lote, linhaId, parte));
        }}
        aoSomarLinha={(loteId) => {
          trocar(loteId, (lote) => ({
            ...lote,
            composicao: [...lote.composicao, novaLinha(idDaLinha(), implantacao)],
          }));
        }}
        aoTirarLinha={(loteId, linhaId) => {
          trocar(loteId, (lote) => ({ ...lote, composicao: lote.composicao.filter(({ id }) => id !== linhaId) }));
        }}
        aoRemover={(id) => {
          setLotes((atual) => atual.filter((lote) => lote.id !== id));
        }}
        aoAdicionar={() => {
          setLotes((atual) => [...atual, novoLote(comandos.novoId(), idDaLinha(), implantacao)]);
        }}
      />
      <div>
        <Botao
          variante="secundario"
          onClick={() => {
            void comandos.salvarLotes(lotes);
          }}
        >
          Salvar todos os lotes ({lotes.length})
        </Botao>
      </div>
    </>
  );
}

function EtapaDosUsuariosComEstado(props: { readonly implantacao: ImplantacaoDaFazenda; readonly comandos: Comandos }) {
  const [codigo, setCodigo] = useState<CodigoDoDono | null>(null);
  return (
    <EtapaDosUsuarios
      implantacao={props.implantacao}
      codigo={codigo}
      aoConvidar={(dono) => {
        void props.comandos.convidarDono(dono);
      }}
      aoCriarSemEmail={(dono) => {
        void props.comandos.criarDonoSemEmail(dono).then(setCodigo);
      }}
    />
  );
}

function EtapaDeAbrirComEstado(props: { readonly implantacao: ImplantacaoDaFazenda; readonly comandos: Comandos }) {
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
  return (
    <EtapaDeAbrir
      implantacao={props.implantacao}
      abrindo={abrindo}
      aoAbrir={() => {
        setAbrindo('sim');
        void props.comandos.abrir().finally(() => {
          setAbrindo('nao');
        });
      }}
    />
  );
}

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
  if (etapa === 4) {
    return (
      <EtapaDosCochos
        implantacao={implantacao}
        aoCadastrar={(cocho) => {
          void comandos.cadastrarCocho(cocho);
        }}
      />
    );
  }
  if (etapa === 5) return <EtapaDoEstoque />;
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
