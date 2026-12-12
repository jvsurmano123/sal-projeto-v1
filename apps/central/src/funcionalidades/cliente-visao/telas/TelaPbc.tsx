import type { DadosDoPbcDaTelaDeVisao, GravadorDoPbc, NotaDoIndicadorDaTelaDeVisao } from '@central/aplicacao';
import { Info } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AcoesDoPbc } from '../componentes/AcoesDoPbc.tsx';
import { BlocoDoPbc, type VisaoDoPbc } from '../componentes/BlocoDoPbc.tsx';
import { ConsolidadoDoCliente } from '../componentes/ConsolidadoDoCliente.tsx';
import { DialogoDoPeriodo } from '../componentes/DialogoDoPeriodo.tsx';
import { AntesEDepois, IndiceDeExecucao } from '../componentes/FaixasDoTopo.tsx';
import { GavetaDoPbc, type ModoDaGaveta, type SalvarNotaDoPbc } from '../componentes/GavetaDoPbc.tsx';
import {
  ComentariosDaConsultora,
  EntregasRecebidas,
  NotasNosIndicadores,
  VisoesInternas,
} from '../componentes/NotasEVisoes.tsx';
import { baixarPdfDoPbc } from '../dados/baixarPdfDoPbc.ts';

export const prancheta = 'T-200' as const;

type Painel = ModoDaGaveta | 'periodo';

const SEM_PERMISSAO_PARA_NOTA = new Set(['acao_fora_do_perfil', 'sem_vinculo_com_a_fazenda']);

function mensagemDaFalhaDaNota(codigo: string): string {
  if (SEM_PERMISSAO_PARA_NOTA.has(codigo)) return 'Só a equipe Máxima vinculada à fazenda escreve nota no PBC.';
  if (codigo === 'sem_conexao') return 'Sem conexão: a nota não foi gravada. Tente de novo quando tiver sinal.';
  return 'Não foi possível gravar a nota. Tente de novo.';
}

function mensagemDaFalhaDoPdf(codigo: string): string {
  if (codigo === 'sem_conexao') return 'Sem conexão: o PDF é gerado no servidor. Tente de novo quando tiver sinal.';
  if (SEM_PERMISSAO_PARA_NOTA.has(codigo)) return 'Seu acesso não permite exportar o PBC desta fazenda.';
  return 'Não foi possível gerar o PDF agora. Tente de novo.';
}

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
  readonly aoCriarNota?: () => void;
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
      <NotasNosIndicadores
        notas={props.notas}
        {...(props.aoCriarNota === undefined ? {} : { aoCriar: props.aoCriarNota })}
      />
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
  readonly podeEscrever: 'sim' | 'nao';
}) {
  const { pbc } = props;
  const equipe = props.visao === 'equipe';
  return (
    <>
      {equipe ? <IndiceDeExecucao indice={pbc.indiceDeExecucao} /> : <AvisoDoPerfil />}
      {props.comparar === 'sim' ? <AntesEDepois comparacao={pbc.antesEDepois} /> : null}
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
        {...(props.podeEscrever === 'sim'
          ? {
              aoCriarNota: () => {
                props.abrir('nota');
              },
            }
          : {})}
      />
    </>
  );
}

function PbcCarregado(props: {
  readonly pbc: DadosDoPbcDaTelaDeVisao;
  readonly visao: VisaoDoPbc;
  readonly comparar: 'sim' | 'nao';
  readonly fazendaId: string;
  readonly gravador: GravadorDoPbc | undefined;
}) {
  const [painel, setPainel] = useState<Painel>();
  const [notas, setNotas] = useState<readonly NotaDoIndicadorDaTelaDeVisao[]>(props.pbc.notas);
  const navegar = useNavigate();
  const { gravador } = props;
  const fechar = () => {
    setPainel(undefined);
  };
  const salvarNota = (indicador: string | null): SalvarNotaDoPbc | undefined =>
    gravador === undefined
      ? undefined
      : async (texto, visibilidade) => {
          const gravada = await gravador.registrarNota({ fazendaId: props.fazendaId, indicador, texto, visibilidade });
          if (!gravada.ok) return mensagemDaFalhaDaNota(gravada.erro.codigo);
          setNotas((anteriores) => [gravada.valor, ...anteriores]);
          fechar();
          return null;
        };
  const aoSalvarNota = salvarNota(painel === 'lotacao' ? 'lotacao' : null);
  return (
    <>
      <ConteudoDoPbc
        pbc={props.pbc}
        visao={props.visao}
        comparar={props.comparar}
        fazendaId={props.fazendaId}
        abrir={setPainel}
        notas={notas}
        podeEscrever={gravador === undefined ? 'nao' : 'sim'}
      />
      {painel === 'lotacao' || painel === 'nota' ? (
        <GavetaDoPbc
          modo={painel}
          detalhe={props.pbc.detalheDaLotacao}
          aoFechar={fechar}
          aoAbrirHistorico={() => {
            void navegar(enderecoDaFazenda(props.fazendaId, 'pastos'));
          }}
          {...(aoSalvarNota === undefined ? {} : { aoSalvarNota })}
        />
      ) : null}
    </>
  );
}

function useExportacaoDoPbc(gravador: GravadorDoPbc | undefined) {
  const [exportando, setExportando] = useState<'sim' | 'nao'>('nao');
  const [falha, setFalha] = useState<string | null>(null);
  const exportar =
    gravador === undefined
      ? undefined
      : async (pedido: Parameters<GravadorDoPbc['exportarPdf']>[0]) => {
          setExportando('sim');
          setFalha(null);
          const gerado = await gravador.exportarPdf(pedido);
          setExportando('nao');
          if (!gerado.ok) {
            setFalha(mensagemDaFalhaDoPdf(gerado.erro.codigo));
            return;
          }
          baixarPdfDoPbc(gerado.valor.nome, gerado.valor.pdfEmBase64);
        };
  return { exportando, falha, exportar };
}

function FalhaDoPdf({ texto }: { readonly texto: string | null }) {
  if (texto === null) return null;
  return (
    <p role="alert" className="text-sm leading-5 text-destructive">
      {texto}
    </p>
  );
}

export function TelaPbc() {
  const { paginaDoCliente } = useCasosDeUso();
  const { gravacaoDoPbc: gravador, consolidado } = paginaDoCliente.visao;
  const leitura = useDadosDaTela(paginaDoCliente.visao.pbc);
  const [visao, setVisao] = useState<VisaoDoPbc>('equipe');
  const [comparar, setComparar] = useState<'sim' | 'nao'>('nao');
  const [periodo, setPeriodo] = useState<string>();
  const [escolhendo, setEscolhendo] = useState<'sim' | 'nao'>('nao');
  const exportacao = useExportacaoDoPbc(gravador);
  const pronto = leitura.estado.tipo === 'pronta' ? leitura.estado.conteudo : undefined;
  const periodoAtual = periodo ?? pronto?.periodo ?? 'Período';
  const { exportar } = exportacao;
  const fecharPeriodo = () => {
    setEscolhendo('nao');
  };
  const aoExportar =
    exportar === undefined || pronto === undefined
      ? {}
      : {
          aoExportar: () => {
            void exportar({ fazendaId: leitura.fazendaId, visao, pbc: pronto });
          },
        };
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
          exportando={exportacao.exportando}
          aoPeriodo={() => {
            setEscolhendo('sim');
          }}
          aoComparar={() => {
            setComparar(comparar === 'sim' ? 'nao' : 'sim');
          }}
          aoVisao={() => {
            setVisao(visao === 'equipe' ? 'cliente' : 'equipe');
          }}
          {...aoExportar}
        />
      }
    >
      {(pbc) => (
        <>
          <FalhaDoPdf texto={exportacao.falha} />
          {consolidado === undefined ? null : <ConsolidadoDoCliente leitor={consolidado} visao={visao} />}
          <PbcCarregado pbc={pbc} visao={visao} comparar={comparar} fazendaId={leitura.fazendaId} gravador={gravador} />
          {escolhendo === 'sim' ? <DialogoDoPeriodo aoFechar={fecharPeriodo} aoAplicar={setPeriodo} /> : null}
        </>
      )}
    </PaginaDaAba>
  );
}
