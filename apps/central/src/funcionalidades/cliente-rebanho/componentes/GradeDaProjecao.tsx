import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { cn } from '@central/ui';
import { useState } from 'react';
import { Cartao } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';
import type { GradeDaProjecao } from './useGradeDaProjecao.ts';

type Celula = { readonly categoria: string; readonly mes: number };

type Epoca = 'aguas' | 'seca';

function faixasDeEpoca(epocas: readonly Epoca[]) {
  return epocas.reduce<{ epoca: Epoca; tamanho: number }[]>((faixas, epoca) => {
    const ultima = faixas[faixas.length - 1];
    if (ultima?.epoca === epoca) return [...faixas.slice(0, -1), { epoca, tamanho: ultima.tamanho + 1 }];
    return [...faixas, { epoca, tamanho: 1 }];
  }, []);
}

function CelulaEditavel(props: {
  readonly celula: Celula;
  readonly grade: GradeDaProjecao;
  readonly editando: Celula | undefined;
  readonly aoEditar: (celula: Celula | undefined) => void;
}) {
  const { celula, grade } = props;
  const valor = grade.valor(celula.categoria, celula.mes);
  const alterada = grade.alterada(celula.categoria, celula.mes) === 'sim';
  const emEdicao = props.editando?.categoria === celula.categoria && props.editando.mes === celula.mes;
  if (emEdicao) {
    return (
      <input
        type="number"
        autoFocus
        aria-label={`${celula.categoria} · mês ${String(celula.mes + 1)}`}
        defaultValue={valor}
        onBlur={(evento) => {
          grade.alterar(celula.categoria, celula.mes, Number(evento.target.value));
          props.aoEditar(undefined);
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Enter') evento.currentTarget.blur();
        }}
        className="h-9 w-full border-2 border-primary bg-card px-2 text-right text-sm tabular-nums"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        props.aoEditar(celula);
      }}
      className={cn(
        'h-9 w-full cursor-pointer px-2 text-right text-sm tabular-nums hover:bg-secondary',
        alterada && 'bg-status-warning-soft',
        valor === 0 && 'text-muted-foreground',
      )}
    >
      {alterada ? '• ' : ''}
      {inteiro(valor)}
    </button>
  );
}

function CabecalhoDaGrade({ projecao }: { readonly projecao: DadosDaProjecaoDaTelaDeRebanho }) {
  return (
    <thead>
      <tr>
        <th aria-hidden="true" />
        {faixasDeEpoca(projecao.epocas).map((faixa, indice) => (
          <th
            key={`${faixa.epoca}-${String(indice)}`}
            colSpan={faixa.tamanho}
            scope="colgroup"
            className={cn(
              'px-2 py-1 text-left text-xs font-semibold',
              faixa.epoca === 'aguas'
                ? 'bg-status-info-soft text-status-info'
                : 'bg-status-warning-soft text-status-warning',
            )}
          >
            {faixa.epoca === 'aguas' ? 'Águas' : 'Seca'}
          </th>
        ))}
        <th aria-hidden="true" />
      </tr>
      <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
        <th scope="col" className="px-3 py-2 text-left">
          Categoria
        </th>
        {projecao.meses.map((mes) => (
          <th key={mes} scope="col" className="px-2 py-2 text-right">
            {mes}
          </th>
        ))}
        <th scope="col" className="px-3 py-2 text-right">
          Movimento
        </th>
      </tr>
    </thead>
  );
}

export function GradeDaProjecaoEditavel(props: {
  readonly projecao: DadosDaProjecaoDaTelaDeRebanho;
  readonly grade: GradeDaProjecao;
}) {
  const [editando, setEditando] = useState<Celula>();
  const { projecao, grade } = props;
  return (
    <Cartao
      titulo="Cabeças projetadas por categoria e mês"
      acao={<span className="text-xs text-muted-foreground">alterada no rascunho • · editando: borda verde</span>}
    >
      <div className="overflow-x-auto">
        <table
          aria-label="Cabeças projetadas por categoria e mês"
          className="w-full min-w-[960px] border-collapse text-sm"
        >
          <CabecalhoDaGrade projecao={projecao} />
          <tbody>
            {projecao.categorias.map((categoria) => (
              <tr key={categoria.nome} className="border-t border-border">
                <th scope="row" className="px-3 text-left font-medium">
                  {categoria.nome}
                </th>
                {projecao.meses.map((mes, indice) => (
                  <td key={mes} className="p-0">
                    <CelulaEditavel
                      celula={{ categoria: categoria.nome, mes: indice }}
                      grade={grade}
                      editando={editando}
                      aoEditar={setEditando}
                    />
                  </td>
                ))}
                <td className="px-3 text-right text-xs text-muted-foreground">{categoria.movimento}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-foreground font-semibold">
              <th scope="row" className="px-3 py-2 text-left">
                Total
              </th>
              {projecao.meses.map((mes, indice) => (
                <td key={mes} className="px-2 text-right tabular-nums">
                  {inteiro(grade.totalDoMes(indice))}
                </td>
              ))}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </Cartao>
  );
}
