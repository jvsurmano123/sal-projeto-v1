import type { OperacaoDeTratoDaTelaDePastagem } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';
import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import {
  areaExecutada,
  numeroPtBr,
  percentualDoTrato,
  quantidadeExecutada,
  situacaoDoTrato,
} from './situacaoDoTrato.ts';

function Situacao({ operacao }: { readonly operacao: OperacaoDeTratoDaTelaDePastagem }) {
  switch (situacaoDoTrato(operacao)) {
    case 'concluida':
      return <SeloDeStatus estado="ok" palavra="Concluída" />;
    case 'em-andamento':
      return <SeloDeStatus estado="info" palavra={`Em andamento · ${String(percentualDoTrato(operacao))}%`} />;
    case 'atrasada':
      return <SeloDeStatus estado="warning" palavra="Atrasada" />;
    case 'a-fazer':
      return <SeloDeStatus estado="offline" palavra="A fazer" icone={CalendarClock} />;
  }
}

function Progresso({ operacao }: { readonly operacao: OperacaoDeTratoDaTelaDePastagem }) {
  const feita = areaExecutada(operacao);
  const quantidade =
    operacao.quantidadePlanejada > 0
      ? ` · ${numeroPtBr(quantidadeExecutada(operacao))} ${operacao.unidade} de ${numeroPtBr(operacao.quantidadePlanejada)} ${operacao.unidade}`
      : '';
  const sufixo = situacaoDoTrato(operacao) === 'a-fazer' ? ' · a fazer' : quantidade;
  return (
    <div className="flex min-w-48 flex-col gap-1">
      <div role="img" aria-label={`${String(percentualDoTrato(operacao))}% executado`} className="h-1.5 bg-secondary">
        <div className="h-full bg-primary" style={{ width: `${String(percentualDoTrato(operacao))}%` }} />
      </div>
      <span className="text-xs text-muted-foreground tabular-nums">
        {numeroPtBr(feita)} de {numeroPtBr(operacao.areaPlanejadaHa)} ha{sufixo}
      </span>
    </div>
  );
}

function Execucoes({ operacao }: { readonly operacao: OperacaoDeTratoDaTelaDePastagem }) {
  return (
    <table aria-label={`Execução de ${operacao.nome}`} className="w-full text-left text-sm">
      <thead className="text-xs font-semibold text-muted-foreground">
        <tr>
          {['Pasto', 'Data (dia da fazenda)', 'Área feita', 'Quantidade usada', 'Lançado por'].map((titulo) => (
            <th key={titulo} scope="col" className="px-3 py-2 whitespace-nowrap">
              {titulo}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {operacao.execucoes.map((execucao) => {
          const conferir = execucao.areaFeitaHa > execucao.areaDoPastoHa;
          return (
            <tr key={execucao.pasto}>
              <td className="px-3 py-2">{execucao.pasto}</td>
              <td className="px-3 py-2">{execucao.data ?? '—'}</td>
              <td className="px-3 py-2 tabular-nums">
                {conferir ? (
                  <span className="font-semibold text-status-warning">
                    ▲ {numeroPtBr(execucao.areaFeitaHa)} de {numeroPtBr(execucao.areaDoPastoHa)} ha?
                  </span>
                ) : (
                  `${numeroPtBr(execucao.areaFeitaHa)} de ${numeroPtBr(execucao.areaDoPastoHa)} ha`
                )}
              </td>
              <td className="px-3 py-2 tabular-nums">
                {execucao.quantidade === null ? '—' : `${numeroPtBr(execucao.quantidade)} ${operacao.unidade}`}
              </td>
              <td className="px-3 py-2 text-muted-foreground">
                {execucao.lancadoPor ?? 'a fazer'}
                {conferir ? <span className="ml-1 font-semibold text-primary">· conferir</span> : null}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function LinhaDaOperacao(props: {
  readonly operacao: OperacaoDeTratoDaTelaDePastagem;
  readonly expandida: 'sim' | 'nao';
  readonly aoAlternar: () => void;
  readonly aoEditar: ((operacao: OperacaoDeTratoDaTelaDePastagem) => void) | undefined;
}) {
  const { operacao, expandida } = props;
  return (
    <>
      <tr className="border-t border-border hover:bg-secondary">
        <td className="px-3 py-2">
          <button
            type="button"
            aria-expanded={expandida === 'sim'}
            onClick={props.aoAlternar}
            className="min-h-11 cursor-pointer text-left font-semibold lg:min-h-0"
          >
            {expandida === 'sim' ? '▾ ' : ''}
            {operacao.nome}
          </button>
          {props.aoEditar === undefined ? null : (
            <button
              type="button"
              aria-label={`Editar ${operacao.nome}`}
              onClick={() => {
                props.aoEditar?.(operacao);
              }}
              className="ml-3 min-h-11 cursor-pointer text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Editar
            </button>
          )}
        </td>
        <td className="px-3 py-2">{operacao.produto}</td>
        <td className="px-3 py-2">{operacao.mes}</td>
        <td className="px-3 py-2 whitespace-nowrap">{operacao.pastos} pastos</td>
        <td className="px-3 py-2">
          <Progresso operacao={operacao} />
        </td>
        <td className="px-3 py-2">
          <Situacao operacao={operacao} />
        </td>
      </tr>
      {expandida === 'sim' ? (
        <tr className="bg-secondary">
          <td colSpan={6} className="px-3 py-2">
            <Execucoes operacao={operacao} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

export function TabelaDeOperacoes(props: {
  readonly operacoes: readonly OperacaoDeTratoDaTelaDePastagem[];
  readonly aoEditar?: (operacao: OperacaoDeTratoDaTelaDePastagem) => void;
}) {
  const [aberta, setAberta] = useState<string | undefined>(props.operacoes[1]?.id);
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Operações de tratos culturais" className="w-full border-collapse text-left text-sm">
        <thead className="bg-secondary text-xs font-semibold">
          <tr>
            {['Operação', 'Produto · dose/ha', 'Mês', 'Pastos', 'Planejado × executado', 'Situação'].map((titulo) => (
              <th key={titulo} scope="col" className="px-3 py-2.5 whitespace-nowrap">
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.operacoes.map((operacao) => (
            <LinhaDaOperacao
              key={operacao.id}
              operacao={operacao}
              expandida={aberta === operacao.id ? 'sim' : 'nao'}
              aoAlternar={() => {
                setAberta(aberta === operacao.id ? undefined : operacao.id);
              }}
              aoEditar={props.aoEditar}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
