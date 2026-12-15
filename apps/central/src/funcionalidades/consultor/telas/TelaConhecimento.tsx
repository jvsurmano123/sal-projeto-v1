import { sucesso, type Resultado } from '@central/dominio';
import { Abas } from '@central/ui';
import { useMemo, useState, type ReactNode } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Indisponivel, SeloDeExemplo, textoDaFalha, Vazio, type ErroDaLeitura } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { CasosDaBase, MateriaisDaBase, NovosNaBase } from '../componentes/NovosNaBase.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import { TrilhaDeFormacao } from '../componentes/TrilhaDeFormacao.tsx';
import type { ConhecimentoDoConsultor, TrilhaDoConsultor } from '../tipos.ts';

export const prancheta = 'T-109' as const;

type IdDaAba = 'trilha' | 'materiais' | 'casos';

type BaseDoConhecimento =
  | { readonly tipo: 'pronta'; readonly valor: ConhecimentoDoConsultor }
  | { readonly tipo: 'indisponivel'; readonly motivo: string };

type Conhecimento = { readonly trilha: TrilhaDoConsultor; readonly base: BaseDoConhecimento };

const MOTIVO_DA_BASE = 'Materiais técnicos e casos de clientes ainda não vêm do banco. Nada é simulado.';
const FALHA_NA_BASE = 'Não foi possível abrir materiais técnicos e casos agora. Tente de novo.';

function baseLida(resultado: Resultado<ConhecimentoDoConsultor, ErroDaLeitura>): BaseDoConhecimento {
  return resultado.ok
    ? { tipo: 'pronta', valor: resultado.valor }
    : {
        tipo: 'indisponivel',
        motivo:
          resultado.erro.motivo ??
          (resultado.erro.codigo === 'indisponivel' ? MOTIVO_DA_BASE : FALHA_NA_BASE),
      };
}

function useConcluirModulo(trilha: TrilhaDoConsultor) {
  const { consultor } = useCasosDeUso();
  const [modulos, setModulos] = useState(trilha.modulos);
  const [aviso, setAviso] = useState<string | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const marcar = (id: string) => {
    setModulos((atual) => atual.map((modulo) => (modulo.id === id ? { ...modulo, situacao: 'concluido' } : modulo)));
  };
  const concluir = (id: string) => {
    if (trilha.origem === 'exemplo') {
      marcar(id);
      setAviso('O progresso só vale nesta tela.');
      return;
    }
    if (trilha.versaoId === null) {
      setFalha('A trilha ainda não foi publicada: nada foi gravado.');
      return;
    }
    void consultor.concluirArtigoDaTrilha({ versaoId: trilha.versaoId, artigoId: id }).then((resultado) => {
      setFalha(resultado.ok ? null : textoDaFalha(resultado.erro));
      if (resultado.ok) marcar(id);
    });
  };
  return { modulos, aviso, falha, concluir };
}

function DaBaseDeExemplo(props: {
  readonly trilha: TrilhaDoConsultor;
  readonly base: BaseDoConhecimento;
  readonly children: (base: ConhecimentoDoConsultor) => ReactNode;
}) {
  if (props.base.tipo === 'indisponivel') return <Indisponivel motivo={props.base.motivo} />;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {props.trilha.origem === 'banco' ? <SeloDeExemplo /> : null}
      {props.children(props.base.valor)}
    </div>
  );
}

function PainelDaTrilha({ conhecimento }: { readonly conhecimento: Conhecimento }) {
  const { trilha, base } = conhecimento;
  const { modulos, aviso, falha, concluir } = useConcluirModulo(trilha);
  return (
    <>
      <AvisoDeExemplo mensagem={aviso} origem={trilha.origem} />
      {falha === null ? null : (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
          {falha}
        </p>
      )}
      <div className={`grid items-start gap-6 ${base.tipo === 'pronta' ? 'lg:grid-cols-[1fr_400px]' : ''}`}>
        {modulos.length === 0 ? (
          <Vazio titulo="Trilha ainda não publicada">
            A diretoria técnica publica a trilha de formação em Padrões Máxima. Quando sair, os artigos aparecem aqui.
          </Vazio>
        ) : (
          <TrilhaDeFormacao titulo={trilha.titulo} modulos={modulos} aoConcluir={concluir} />
        )}
        {base.tipo === 'pronta' ? (
          <DaBaseDeExemplo trilha={trilha} base={base}>
            {({ materiais, casos }) => <NovosNaBase materiais={materiais} casos={casos} />}
          </DaBaseDeExemplo>
        ) : null}
      </div>
    </>
  );
}

function CorpoDoConhecimento({ conhecimento }: { readonly conhecimento: Conhecimento }) {
  const [ativa, setAtiva] = useState<IdDaAba>('trilha');
  const { trilha, base } = conhecimento;
  const quantos = (lista: (valor: ConhecimentoDoConsultor) => ReadonlyArray<unknown>) =>
    base.tipo === 'pronta' ? ` · ${String(lista(base.valor).length)}` : '';
  const abas = [
    { id: 'trilha', rotulo: 'Trilha de formação' },
    { id: 'materiais', rotulo: `Materiais técnicos${quantos(({ materiais }) => materiais)}` },
    { id: 'casos', rotulo: `Casos de clientes${quantos(({ casos }) => casos)}` },
  ] as const;
  return (
    <Abas
      rotulo="Conhecimento"
      abas={abas}
      ativa={ativa}
      aoMudar={(id) => {
        setAtiva(id === 'materiais' || id === 'casos' ? id : 'trilha');
      }}
    >
      <div className="flex flex-col gap-4 pt-6">
        {ativa === 'materiais' ? (
          <DaBaseDeExemplo trilha={trilha} base={base}>
            {({ materiais }) => <MateriaisDaBase materiais={materiais} />}
          </DaBaseDeExemplo>
        ) : null}
        {ativa === 'casos' ? (
          <DaBaseDeExemplo trilha={trilha} base={base}>
            {({ casos }) => <CasosDaBase casos={casos} />}
          </DaBaseDeExemplo>
        ) : null}
        {ativa === 'trilha' ? <PainelDaTrilha conhecimento={conhecimento} /> : null}
      </div>
    </Abas>
  );
}

export function TelaConhecimento() {
  const { exemplos } = useCasosDeUso();
  const { lerTrilha, lerConhecimento } = exemplos.consultor;
  const ler = useMemo(
    () => async () => {
      const [trilha, base] = await Promise.all([lerTrilha(), lerConhecimento()]);
      if (!trilha.ok) return trilha;
      return sucesso<Conhecimento>({ trilha: trilha.valor, base: baseLida(base) });
    },
    [lerTrilha, lerConhecimento],
  );
  return (
    <TelaDeExemplo
      ler={ler}
      origemDe={({ trilha }) => trilha.origem}
      sobretitulo="Planejamento e apoio"
      titulo="Conhecimento"
      descricao="Só para a equipe Máxima · conteúdo mantido pela diretoria técnica"
    >
      {(conhecimento) => <CorpoDoConhecimento conhecimento={conhecimento} />}
    </TelaDeExemplo>
  );
}
