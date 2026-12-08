import type { DadosDoPbcDaTelaDeVisao, NotaDoIndicadorDaTelaDeVisao } from '@central/aplicacao';
import { Info } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { useIndisponivel } from '../../comum';
import { AcoesDoPbc } from '../componentes/AcoesDoPbc.tsx';
import { BlocoDoPbc, type VisaoDoPbc } from '../componentes/BlocoDoPbc.tsx';
import { DialogoDoPeriodo } from '../componentes/DialogoDoPeriodo.tsx';
import { AntesEDepois, IndiceDeExecucao } from '../componentes/FaixasDoTopo.tsx';
import { GavetaDoPbc, type ModoDaGaveta } from '../componentes/GavetaDoPbc.tsx';
import {
  ComentariosDaConsultora,
  EntregasRecebidas,
  NotasNosIndicadores,
  VisoesInternas,
} from '../componentes/NotasEVisoes.tsx';

export const prancheta = 'T-200' as const;

type Painel = ModoDaGaveta | 'periodo';

function AvisoDoPerfil() {
  return (
    <p className="flex items-start gap-2 border-l-3 border-status-info bg-status-info-soft px-3 py-2 text-sm leading-5 text-foreground">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-info" />
      <span>
        Seu perfil é <strong>só leitura</strong>: os valores em R$ ficam ocultos. Peça ao dono da fazenda se precisar
        vê-los.
      </span>
    </p>
  );
}

function Rodape(props: {
  readonly pbc: DadosDoPbcDaTelaDeVisao;
  readonly notas: readonly NotaDoIndicadorDaTelaDeVisao[];
  readonly visao: VisaoDoPbc;
  readonly fazendaId: string;
  readonly aoCriarNota: () => void;
}) {
  if (props.visao === 'cliente') {
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ComentariosDaConsultora notas={props.notas} />
        <EntregasRecebidas entregas={props.pbc.entregasRecebidas} fazendaId={props.fazendaId} />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <NotasNosIndicadores notas={props.notas} aoCriar={props.aoCriarNota} />
      <VisoesInternas linhas={props.pbc.visoesInternas} />
    </div>
  );
}

function ConteudoDoPbc(props: {
  readonly pbc: DadosDoPbcDaTelaDeVisao;
  readonly visao: VisaoDoPbc;
  readonly comparar: 'sim' | 'nao';
  readonly fazendaId: string;
  readonly abrir: (painel: Painel) => void;
  readonly notas: readonly NotaDoIndicadorDaTelaDeVisao[];
  readonly simular: () => void;
}) {
  const { pbc } = props;
  const equipe = props.visao === 'equipe';
  return (
    <>
      {equipe ? <IndiceDeExecucao indice={pbc.indiceDeExecucao} /> : <AvisoDoPerfil />}
      {props.comparar === 'sim' ? <AntesEDepois comparacao={pbc.antesEDepois} aoExplicar={props.simular} /> : null}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {pbc.blocos.map((bloco) => (
          <BlocoDoPbc
            key={bloco.id}
            bloco={bloco}
            fazendaId={props.fazendaId}
            visao={props.visao}
            aoAbrirDetalhe={() => {
              props.abrir('lotacao');
            }}
          />
        ))}
      </div>
      <Rodape
        pbc={pbc}
        notas={equipe ? props.notas : props.notas.filter((nota) => nota.visibilidade === 'publica')}
        visao={props.visao}
        fazendaId={props.fazendaId}
        aoCriarNota={() => {
          props.abrir('nota');
        }}
      />
    </>
  );
}

function PbcCarregado(props: {
  readonly pbc: DadosDoPbcDaTelaDeVisao;
  readonly visao: VisaoDoPbc;
  readonly comparar: 'sim' | 'nao';
  readonly fazendaId: string;
  readonly simular: () => void;
}) {
  const [painel, setPainel] = useState<Painel>();
  const [notas, setNotas] = useState<readonly NotaDoIndicadorDaTelaDeVisao[]>(props.pbc.notas);
  const navegar = useNavigate();
  const fechar = () => {
    setPainel(undefined);
  };
  return (
    <>
      <ConteudoDoPbc
        pbc={props.pbc}
        visao={props.visao}
        comparar={props.comparar}
        fazendaId={props.fazendaId}
        abrir={setPainel}
        notas={notas}
        simular={props.simular}
      />
      {painel === 'lotacao' || painel === 'nota' ? (
        <GavetaDoPbc
          modo={painel}
          detalhe={props.pbc.detalheDaLotacao}
          aoFechar={fechar}
          aoAbrirHistorico={() => {
            void navegar(enderecoDaFazenda(props.fazendaId, 'pastos'));
          }}
          aoSalvarNota={(texto, visibilidade) => {
            setNotas([
              { id: `nova-${String(notas.length)}`, visibilidade, texto, autor: props.pbc.consultora, data: 'agora' },
              ...notas,
            ]);
            props.simular();
            fechar();
          }}
        />
      ) : null}
    </>
  );
}

export function TelaPbc() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.visao.pbc);
  const [visao, setVisao] = useState<VisaoDoPbc>('equipe');
  const [comparar, setComparar] = useState<'sim' | 'nao'>('nao');
  const [periodo, setPeriodo] = useState<string>();
  const [escolhendo, setEscolhendo] = useState<'sim' | 'nao'>('nao');
  const { aviso, tentar: simular } = useIndisponivel(
    'Exportar o PBC e as ações do painel ainda não gravam no banco. Nada é simulado.',
  );
  const periodoAtual = periodo ?? (leitura.estado.tipo === 'pronta' ? leitura.estado.conteudo.periodo : 'Período');
  return (
    <PaginaDaAba
      sobretitulo="Painel de bordo do cliente"
      titulo="Visão · PBC"
      leitura={leitura}
      acoes={
        <AcoesDoPbc
          periodo={periodoAtual}
          visao={visao}
          comparar={comparar}
          aoPeriodo={() => {
            setEscolhendo('sim');
          }}
          aoComparar={() => {
            setComparar(comparar === 'sim' ? 'nao' : 'sim');
          }}
          aoVisao={() => {
            setVisao(visao === 'equipe' ? 'cliente' : 'equipe');
          }}
          aoExportar={simular}
        />
      }
    >
      {(pbc) => (
        <>
          <PbcCarregado pbc={pbc} visao={visao} comparar={comparar} fazendaId={leitura.fazendaId} simular={simular} />
          {aviso}
          {escolhendo === 'sim' ? (
            <DialogoDoPeriodo
              aoFechar={() => {
                setEscolhendo('nao');
              }}
              aoAplicar={setPeriodo}
            />
          ) : null}
        </>
      )}
    </PaginaDaAba>
  );
}
