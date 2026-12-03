import type { DadosDoPlanoTaticoDaTelaDePlanos } from '@central/aplicacao';
import { Abas, BarraDoDocumento, Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Dialogo, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoSimulado } from '../componentes/AvisoSimulado.tsx';
import { numero, percentualComSinal, totaisDoCronograma, TODOS_OS_SISTEMAS } from '../componentes/calculosDoPlano.ts';
import { CronogramaDeAbates } from '../componentes/CronogramaDeAbates.tsx';
import { DialogoDeSistema } from '../componentes/DialogoDeSistema.tsx';
import { EntradasDoPlano } from '../componentes/EntradasDoPlano.tsx';
import { SistemasDeTerminacao } from '../componentes/SistemasDeTerminacao.tsx';
import { contarEntradasPorSistema, useRascunhoDoPlano } from '../componentes/useRascunhoDoPlano.ts';

export const prancheta = 'T-240' as const;

type AbaInterna = 'cronograma' | 'entradas' | 'sistemas';
type Aberto = 'versoes' | 'novo-sistema' | 'nenhum';

const ABAS_INTERNAS: readonly AbaInterna[] = ['cronograma', 'entradas', 'sistemas'];

function abaInterna(id: string): AbaInterna {
  return ABAS_INTERNAS.find((aba) => aba === id) ?? 'cronograma';
}

function Resumo({ conteudo }: { readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos }) {
  const totais = totaisDoCronograma(conteudo.meses, TODOS_OS_SISTEMAS);
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <p className="max-w-xl text-sm text-muted-foreground">
        Quantas cabeças fecham em cada sistema de terminação e quando saem para o abate.
      </p>
      <dl className="flex flex-wrap gap-8 text-right">
        <div>
          <dt className="text-xs text-muted-foreground">Abates planejados (12 meses)</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {numero(totais.saem)} <span className="text-[13px] font-normal text-muted-foreground">cab</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Realizado até o mês corrente</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {numero(totais.realizado)}{' '}
            <span className="text-[13px] font-normal text-muted-foreground">
              de {numero(totais.planoMedido)} cab · {percentualComSinal(totais.realizado, totais.planoMedido)}
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );
}

function Versoes(props: { readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos; readonly aoFechar: () => void }) {
  return (
    <Dialogo forma="gaveta" sobretitulo="Plano Tático" titulo="Versões" aoFechar={props.aoFechar}>
      <ul className="flex flex-col gap-2">
        {props.conteudo.versoes.map((versao) => (
          <li key={versao.versao} className="border border-border p-3 text-sm">
            <strong>v{versao.versao}</strong> · {versao.nota}
          </li>
        ))}
      </ul>
    </Dialogo>
  );
}

type Rascunho = ReturnType<typeof useRascunhoDoPlano>;

function PainelDoPlano(props: {
  readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos;
  readonly rascunho: Rascunho;
  readonly aoSimular: () => void;
  readonly aoNovoSistema: () => void;
}) {
  const { conteudo, rascunho } = props;
  const [aba, setAba] = useState<AbaInterna>('cronograma');
  const [sistema, setSistema] = useState(TODOS_OS_SISTEMAS);
  return (
    <Abas
      rotulo="Plano Tático"
      ativa={aba}
      aoMudar={(id) => {
        setAba(abaInterna(id));
      }}
      abas={[
        { id: 'cronograma', rotulo: 'Cronograma de abates' },
        { id: 'entradas', rotulo: `Entradas ${String(rascunho.entradas.length)}` },
        { id: 'sistemas', rotulo: `Sistemas de terminação ${String(rascunho.sistemas.length)}` },
      ]}
    >
      {aba === 'cronograma' ? (
        <CronogramaDeAbates
          conteudo={conteudo}
          sistema={sistema}
          aoMudarSistema={setSistema}
          aoMudarPeriodo={props.aoSimular}
        />
      ) : null}
      {aba === 'entradas' ? (
        <EntradasDoPlano entradas={rascunho.entradas} sistemas={rascunho.sistemas} {...rascunho.mudancasDeEntradas} />
      ) : null}
      {aba === 'sistemas' ? (
        <SistemasDeTerminacao
          sistemas={rascunho.sistemas}
          entradasPorSistema={contarEntradasPorSistema(rascunho.entradas)}
          aoNovo={props.aoNovoSistema}
          aoEditar={props.aoSimular}
          {...rascunho.mudancasDeSistemas}
        />
      ) : null}
    </Abas>
  );
}

function Corpo({ conteudo }: { readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos }) {
  const rascunho = useRascunhoDoPlano(conteudo);
  const [aberto, setAberto] = useState<Aberto>('nenhum');
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  const simular = () => {
    setSimulado('sim');
  };
  const fechar = () => {
    setAberto('nenhum');
  };
  return (
    <>
      <BarraDoDocumento
        documento={conteudo.titulo}
        alteracoes={rascunho.alteracoes}
        versaoBase={conteudo.versaoPublicada}
        detalheDaBase={conteudo.detalheDaBase}
        editando={conteudo.editando}
        acoes={
          <>
            <Botao
              variante="texto"
              onClick={() => {
                setAberto('versoes');
              }}
            >
              Versões
            </Botao>
            <Botao variante="secundario" onClick={simular}>
              Entregar
            </Botao>
          </>
        }
        aoSalvar={simular}
        aoPublicar={simular}
      />
      <Resumo conteudo={conteudo} />
      <PainelDoPlano
        conteudo={conteudo}
        rascunho={rascunho}
        aoSimular={simular}
        aoNovoSistema={() => {
          setAberto('novo-sistema');
        }}
      />
      <AvisoSimulado ativo={simulado} />
      {aberto === 'versoes' ? <Versoes conteudo={conteudo} aoFechar={fechar} /> : null}
      {aberto === 'novo-sistema' ? (
        <DialogoDeSistema
          aoFechar={fechar}
          aoConfirmar={(novo) => {
            rascunho.mudancasDeSistemas.aoCriar(novo);
            fechar();
          }}
        />
      ) : null}
    </>
  );
}

export function TelaPlanoTatico() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.planos.planoTatico);
  return (
    <PaginaDaAba titulo="Plano Tático" leitura={leitura}>
      {(conteudo) => <Corpo conteudo={conteudo} />}
    </PaginaDaAba>
  );
}
