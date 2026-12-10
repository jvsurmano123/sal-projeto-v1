import type { DadosDoPlanoTaticoDaTelaDePlanos } from '@central/aplicacao';
import { Abas, BarraDoDocumento, Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Dialogo, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { useGravacaoDoPlano, type GravacaoDoPlano } from '../dados/useGravacaoDoPlano.ts';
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
        <EntradasDoPlano
          entradas={rascunho.entradas}
          sistemas={rascunho.sistemas}
          categorias={conteudo.categorias}
          {...rascunho.mudancasDeEntradas}
        />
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

function BarraDoPlano(props: {
  readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos;
  readonly alteracoes: number;
  readonly aoSalvar: () => void;
  readonly aoPublicar: () => void;
  readonly aoVerVersoes: () => void;
}) {
  return (
    <BarraDoDocumento
      documento={props.conteudo.titulo}
      alteracoes={props.alteracoes}
      versaoBase={props.conteudo.versaoPublicada}
      detalheDaBase={props.conteudo.detalheDaBase}
      editando={props.conteudo.editando}
      acoes={
        <Botao variante="texto" onClick={props.aoVerVersoes}>
          Versões
        </Botao>
      }
      aoSalvar={props.aoSalvar}
      aoPublicar={props.aoPublicar}
    />
  );
}

function Corpo(props: {
  readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos;
  readonly gravacaoDoPlano: GravacaoDoPlano | undefined;
}) {
  const { conteudo } = props;
  const rascunho = useRascunhoDoPlano(conteudo);
  const gravacao = useGravacaoDoPlano({ conteudo, rascunho }, props.gravacaoDoPlano);
  const [aberto, setAberto] = useState<Aberto>('nenhum');
  const fechar = () => {
    setAberto('nenhum');
  };
  return (
    <>
      {conteudo.versaoPublicada === 0 && conteudo.sistemas.length === 0 ? (
        <p className="border border-dashed border-muted-foreground bg-status-estimated-soft px-3 py-2 text-sm leading-5 text-foreground">
          Ainda não há Plano Tático publicado nesta fazenda. Cadastre um sistema e uma entrada e salve o rascunho.
        </p>
      ) : null}
      <BarraDoPlano
        conteudo={conteudo}
        alteracoes={rascunho.alteracoes}
        aoSalvar={gravacao.salvar}
        aoPublicar={gravacao.publicar}
        aoVerVersoes={() => {
          setAberto('versoes');
        }}
      />
      <Resumo conteudo={conteudo} />
      <PainelDoPlano
        conteudo={conteudo}
        rascunho={rascunho}
        aoSimular={() => {}}
        aoNovoSistema={() => {
          setAberto('novo-sistema');
        }}
      />
      {gravacao.erro === null ? null : (
        <p role="alert" className="text-sm leading-5 text-destructive">
          {gravacao.erro}
        </p>
      )}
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
  const gravador = paginaDoCliente.planos.gravacaoDoPlanoTatico;
  return (
    <PaginaDaAba titulo="Plano Tático" leitura={leitura}>
      {(conteudo) => (
        <Corpo
          conteudo={conteudo}
          gravacaoDoPlano={
            leitura.estado.tipo === 'pronta' && leitura.estado.origem === 'real' && gravador !== undefined
              ? { gravador, fazendaId: leitura.fazendaId, recarregar: leitura.tentarDeNovo }
              : undefined
          }
        />
      )}
    </PaginaDaAba>
  );
}
