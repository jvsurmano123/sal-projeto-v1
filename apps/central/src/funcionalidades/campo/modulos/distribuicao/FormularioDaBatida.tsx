import type { FichaDaBatidaDoCampo } from '@central/aplicacao';
import { RodapeDoFormulario } from '@central/ui';
import { FileText } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { diaCurto } from '../../componentes/formatos.ts';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import {
  fatoDaBatida,
  resumoDaBatida,
  type OpcaoDeBatida,
  type ResumoDaBatida,
  type ValoresDaBatida,
} from './apoio/calculosDaBatida.ts';
import { CamposDaBatida } from './apoio/CamposDaBatida.tsx';
import { ErroDoLancamento } from './apoio/ErroDoLancamento.tsx';
import { sacosPorExtenso } from './apoio/numeros.ts';
import { useFichaDaBatida } from './apoio/useFichaDaBatida.ts';
import { useSalvarLancamento } from './apoio/useSalvarLancamento.ts';
import { faltaEncurtar, passouDoLimite } from '../../componentes/limiteDoTexto.ts';

export type PropsFormularioDaBatida = {
  readonly opcao: OpcaoDeBatida;
  readonly opcoes: ReadonlyArray<OpcaoDeBatida>;
  readonly aoTrocarSuplemento: (suplementoId: string) => void;
};

function BotaoDaFicha({
  ficha,
  conexao,
  habilitado,
}: {
  readonly ficha: FichaDaBatidaDoCampo;
  readonly conexao: 'online' | 'offline';
  readonly habilitado: 'pode' | 'nao_pode';
}) {
  const { estado, gerar } = useFichaDaBatida();
  return (
    <>
      <button
        type="button"
        disabled={conexao === 'offline' || habilitado === 'nao_pode' || estado === 'baixando'}
        onClick={() => void gerar(ficha)}
        className="flex min-h-14 items-center justify-center gap-2 border-2 border-foreground bg-card text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary disabled:border-dashed disabled:border-input disabled:bg-secondary"
      >
        <FileText aria-hidden="true" size={22} />
        {estado === 'baixando' ? 'Gerando a ficha…' : 'Ficha da batida em PDF'}
      </button>
      {estado === 'falhou' ? (
        <p role="alert" className="text-base font-medium text-destructive">
          Não deu para gerar a ficha agora. Confira o sinal e tente de novo.
        </p>
      ) : null}
    </>
  );
}

function podeGerarAFicha({ sacos }: ResumoDaBatida, { observacao }: ValoresDaBatida): 'pode' | 'nao_pode' {
  return sacos === null || passouDoLimite(observacao) ? 'nao_pode' : 'pode';
}

function CorpoDaBatida({
  opcoes,
  opcao,
  insumos,
  valores,
  resumo,
  ficha,
  conexao,
  aoTrocarSuplemento,
  aoMudar,
  situacao,
}: {
  readonly opcoes: ReadonlyArray<OpcaoDeBatida>;
  readonly opcao: OpcaoDeBatida;
  readonly insumos: ReturnType<typeof useFazendaNoCampo>['campo']['foto']['insumos'];
  readonly valores: ValoresDaBatida;
  readonly resumo: ResumoDaBatida;
  readonly ficha: FichaDaBatidaDoCampo;
  readonly conexao: 'online' | 'offline';
  readonly aoTrocarSuplemento: (suplementoId: string) => void;
  readonly aoMudar: (parte: Partial<ValoresDaBatida>) => void;
  readonly situacao: ReturnType<typeof useSalvarLancamento>['situacao'];
}) {
  return (
    <>
      <CamposDaBatida
        opcoes={opcoes}
        opcao={opcao}
        insumos={insumos}
        valores={valores}
        resumo={resumo}
        aoTrocarSuplemento={aoTrocarSuplemento}
        aoMudar={aoMudar}
      />
      <ErroDoLancamento situacao={situacao} />
      <BotaoDaFicha ficha={ficha} conexao={conexao} habilitado={podeGerarAFicha(resumo, valores)} />
    </>
  );
}

export function FormularioDaBatida({ opcao, opcoes, aoTrocarSuplemento }: PropsFormularioDaBatida) {
  const { fazendaId, campo, diaDoLancamento, nomeDaFazenda, online, perfil } = useFazendaNoCampo();
  const navegar = useNavigate();
  const base = `/campo/${fazendaId}`;
  const { situacao, salvar } = useSalvarLancamento(base);
  const [valores, setValores] = useState<ValoresDaBatida>({ sacosTexto: '', extras: [], observacao: '' });
  const resumo = resumoDaBatida(campo.foto, opcao, valores);
  const { sacos } = resumo;
  const oQueFalta = resumo.oQueFalta ?? faltaEncurtar(valores.observacao);
  const registrar = async () => {
    if (sacos === null) return;
    await salvar(fatoDaBatida(opcao, sacos, valores), `Registrado · ${sacosPorExtenso(sacos)}`);
  };
  const ficha: FichaDaBatidaDoCampo = {
    fazendaId,
    nomeDaFazenda,
    dia: diaDoLancamento,
    suplemento: opcao.suplemento.nome,
    formula: `v${String(opcao.formula.numero)}`,
    sacos: sacos ?? 0,
    ingredientes: resumo.linhas.map(({ nome, quilos }) => ({ nome, quilos })),
    observacao: valores.observacao.trim() === '' ? null : valores.observacao,
    responsavel: perfil.nome ?? 'Equipe da fazenda',
  };
  return (
    <TelaDoCampo
      titulo="Batida"
      subtitulo={`${nomeDaFazenda} · ${diaCurto(diaDoLancamento)}`}
      rodape={
        <RodapeDoFormulario
          rotulo={sacos === null ? 'Registrar batida' : `Registrar ${sacosPorExtenso(sacos)}`}
          aoSalvar={() => void registrar()}
          aoFalar={() => void navegar(`${base}/voz?tela=batida`)}
          {...(oQueFalta === undefined ? {} : { oQueFalta })}
          carregando={situacao.tipo === 'salvando'}
          {...(situacao.tipo === 'salvo' ? { confirmacao: situacao.texto } : {})}
        />
      }
    >
      <CorpoDaBatida
        opcoes={opcoes}
        opcao={opcao}
        insumos={campo.foto.insumos}
        valores={valores}
        resumo={resumo}
        ficha={ficha}
        conexao={online ? 'online' : 'offline'}
        aoTrocarSuplemento={aoTrocarSuplemento}
        aoMudar={(parte) => {
          setValores({ ...valores, ...parte });
        }}
        situacao={situacao}
      />
    </TelaDoCampo>
  );
}
