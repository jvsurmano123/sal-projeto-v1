import { Botao } from '@central/ui';
import { useRef, useState } from 'react';
import { EtapaDoEstoque } from '../componentes/EtapaDoEstoque.tsx';
import { EtapaDosCochos } from '../componentes/EtapaDosCochos.tsx';
import { EtapaDosLotes } from '../componentes/EtapasDaImplantacao.tsx';
import { EtapaDeAbrir, EtapaDosUsuarios, type CodigoDoDono } from '../componentes/EtapasDoDonoEDaAbertura.tsx';
import type { ImplantacaoDaFazenda, LinhaDaComposicaoNaImplantacao, LoteDaImplantacao } from '../tipos.ts';
import type { useComandosDaImplantacao } from './useComandosDaImplantacao.ts';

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

export function EtapaDosLotesComEstado(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly comandos: Comandos;
}) {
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

export function EtapaDosUsuariosComEstado(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly comandos: Comandos;
}) {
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

export function EtapaDeAbrirComEstado(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly comandos: Comandos;
}) {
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

export function EtapaOpcional(props: {
  readonly etapa: 'cochos' | 'estoque';
  readonly implantacao: ImplantacaoDaFazenda;
  readonly comandos: Comandos;
}) {
  if (props.etapa === 'cochos') {
    return (
      <EtapaDosCochos
        implantacao={props.implantacao}
        aoCadastrar={(cocho) => {
          void props.comandos.cadastrarCocho(cocho);
        }}
      />
    );
  }
  return (
    <EtapaDoEstoque
      implantacao={props.implantacao}
      aoGravar={(saldo) => {
        void props.comandos.gravarSaldoInicial(saldo);
      }}
    />
  );
}
