import type { DadosDaImportacaoDaTelaDeCadastro, PoligonoDaTelaDeCadastro } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Seletor } from '../../cliente/index.ts';
import { LinhaDoPoligono } from './LinhaDoPoligono.tsx';
import { MapaDaPrevia } from './MapaDaPrevia.tsx';
import { useRascunhoDaImportacao } from './useRascunhoDaImportacao.ts';

function oQueFalta(incluidos: number, semNome: number) {
  if (incluidos === 0) return 'Selecione ao menos um polígono';
  return semNome > 0 ? 'Dê nome a todos os pastos' : undefined;
}

type Rascunho = ReturnType<typeof useRascunhoDaImportacao>;

function ListaDePoligonos(props: {
  readonly conteudo: DadosDaImportacaoDaTelaDeCadastro;
  readonly rascunho: Rascunho;
  readonly selecionadoId: string | undefined;
  readonly aoSelecionar: (id: string) => void;
}) {
  return (
    <ul aria-label="Polígonos detectados" className="border border-border bg-card">
      {props.conteudo.poligonos.map((poligono) => {
        const edicao = props.rascunho.itens[poligono.id];
        if (edicao === undefined) return null;
        return (
          <LinhaDoPoligono
            key={poligono.id}
            poligono={poligono}
            edicao={edicao}
            retiros={props.conteudo.retiros}
            selecionado={props.selecionadoId === poligono.id ? 'sim' : 'nao'}
            aoSelecionar={() => {
              props.aoSelecionar(poligono.id);
            }}
            aoMudar={(mudanca) => {
              props.rascunho.atualizar(poligono.id, mudanca);
            }}
          />
        );
      })}
      {props.conteudo.poligonosOcultos > 0 ? (
        <li className="border-t border-border px-3 py-2 text-[13px] leading-4 text-muted-foreground">
          {`+ ${String(props.conteudo.poligonosOcultos)} polígonos · role para ver`}
        </li>
      ) : null}
    </ul>
  );
}

function RodapeDaPrevia(props: {
  readonly semRetiro: number;
  readonly motivo: string | undefined;
  readonly bloqueado: 'sim' | 'nao';
  readonly total: number;
  readonly aoTrocar: () => void;
  readonly aoConfirmar: () => void;
}) {
  return (
    <>
      {props.semRetiro > 0 ? (
        <p
          role="alert"
          className="border-l-3 border-destructive bg-status-danger-soft px-3 py-2.5 text-sm leading-5 text-destructive"
        >
          <strong>{`${String(props.semRetiro)} ${props.semRetiro === 1 ? 'polígono sem retiro' : 'polígonos sem retiro'}.`}</strong>{' '}
          Atribua todos os pastos a um retiro primeiro.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Botao variante="secundario" onClick={props.aoTrocar}>
          Descartar
        </Botao>
        <Botao disabled={props.bloqueado === 'sim'} onClick={props.aoConfirmar}>
          {props.motivo ?? `Salvar tudo (${String(props.total)})`}
        </Botao>
      </div>
    </>
  );
}

function CabecalhoDaPrevia(props: {
  readonly conteudo: DadosDaImportacaoDaTelaDeCadastro;
  readonly rascunho: Rascunho;
  readonly aoTrocar: () => void;
  readonly aoSeparar: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm leading-5 text-foreground">
          <strong>{props.conteudo.arquivo}</strong> · {props.conteudo.tamanhoKb} KB
        </p>
        <Botao variante="secundario" onClick={props.aoTrocar}>
          Trocar arquivo
        </Botao>
      </div>
      <Seletor
        rotulo="Retiro padrão (opcional)"
        valor={props.rascunho.retiroPadraoId}
        opcoes={props.conteudo.retiros.map((retiro) => ({ valor: retiro.id, rotulo: retiro.nome }))}
        aoMudar={props.rascunho.escolherPadrao}
      />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Novos polígonos começam com esse retiro; você pode alterar por item ou usar a separação inteligente.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-[3px] bg-secondary px-2 py-1 text-[13px] leading-4 font-semibold text-foreground">
          {`${String(props.conteudo.poligonos.length)} polígonos detectados`}
        </span>
        <Botao variante="texto" onClick={props.aoSeparar}>
          Separar por retiro (inteligente)
        </Botao>
      </div>
    </>
  );
}

function PoligonosEscolhidos(props: { readonly rascunho: Rascunho }): ReadonlyArray<PoligonoDaTelaDeCadastro> {
  return props.rascunho.incluidos.map((poligono) => {
    const edicao = props.rascunho.itens[poligono.id];
    if (edicao === undefined) return poligono;
    const capacidade = Number(edicao.capacidade.replace(',', '.'));
    return {
      ...poligono,
      nome: edicao.nome.trim(),
      retiroId: edicao.retiroId,
      capacidadeUa: Number.isFinite(capacidade) && capacidade > 0 ? capacidade : null,
    };
  });
}

export function PreviaDaImportacao(props: {
  readonly conteudo: DadosDaImportacaoDaTelaDeCadastro;
  readonly aoTrocar: () => void;
  readonly aoSeparar: () => void;
  readonly aoConfirmar: (poligonos: ReadonlyArray<PoligonoDaTelaDeCadastro>) => void;
}) {
  const { conteudo } = props;
  const rascunho = useRascunhoDaImportacao(conteudo);
  const [selecionadoId, setSelecionadoId] = useState<string>();
  const motivo = oQueFalta(rascunho.incluidos.length, rascunho.semNome.length);
  const semRetiro = rascunho.semRetiro.length;
  const bloqueado = motivo !== undefined || semRetiro > 0;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="flex min-w-0 flex-col gap-3 border border-border bg-card p-4">
        <CabecalhoDaPrevia
          conteudo={conteudo}
          rascunho={rascunho}
          aoTrocar={props.aoTrocar}
          aoSeparar={props.aoSeparar}
        />
        <ListaDePoligonos
          conteudo={conteudo}
          rascunho={rascunho}
          selecionadoId={selecionadoId}
          aoSelecionar={setSelecionadoId}
        />
        <RodapeDaPrevia
          semRetiro={semRetiro}
          motivo={motivo}
          bloqueado={bloqueado ? 'sim' : 'nao'}
          total={rascunho.incluidos.length}
          aoTrocar={props.aoTrocar}
          aoConfirmar={() => {
            props.aoConfirmar(PoligonosEscolhidos({ rascunho }));
          }}
        />
      </section>
      <section className="flex min-w-0 flex-col self-start border border-border bg-card">
        <h3 className="px-4 py-3 text-sm leading-5 font-semibold text-foreground">
          Pré-visualização · o polígono escolhido fica destacado
        </h3>
        <MapaDaPrevia
          poligonos={conteudo.poligonos}
          incluidos={rascunho.incluidos.map((poligono) => poligono.id)}
          selecionadoId={selecionadoId}
          semRetiroIds={rascunho.semRetiro.map((poligono) => poligono.id)}
        />
      </section>
    </div>
  );
}
