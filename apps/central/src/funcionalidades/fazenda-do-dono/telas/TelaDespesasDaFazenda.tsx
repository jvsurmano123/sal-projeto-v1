import { FileDown, Receipt } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Escolha, SeloDeExemplo, textoEmReais, useLeitura, Vazio } from '../../comum';
import { usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { ExtratoDeDespesas } from '../tiposDasDespesas.ts';

export const prancheta = 'T-412' as const;

const MESES_NA_LISTA = 6;

function mesDe(hoje: string): string {
  return `${hoje.slice(0, 7)}-01`;
}

function nomeDoMes(mes: string): string {
  const formato = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return formato.format(Date.parse(`${mes.slice(0, 7)}-01T12:00:00Z`));
}

function mesesRecentes(hoje: string): ReadonlyArray<{ readonly valor: string; readonly rotulo: string }> {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  return Array.from({ length: MESES_NA_LISTA }, (_, indice) => {
    const total = ano * 12 + (mes - 1) - indice;
    const doMes = `${String(Math.floor(total / 12))}-${String((total % 12) + 1).padStart(2, '0')}-01`;
    return { valor: doMes, rotulo: nomeDoMes(doMes) };
  });
}

function SemAcessoAosValores() {
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Despesas e reembolso" titulo="Despesas e reembolso">
        O extrato de despesas mostra valores em reais.
      </CabecalhoDaPagina>
      <p className="max-w-[560px] text-sm leading-5 text-muted-foreground">
        Você não vê valores em reais nesta fazenda. Peça ao dono para liberar &quot;valores em reais&quot; no seu acesso
        (D-054).
      </p>
    </MolduraDaPagina>
  );
}

function FotoDoRecibo({ item }: { readonly item: ExtratoDeDespesas['itens'][number] }) {
  if (item.fotoUrl === null) return <span className="text-[13px] text-muted-foreground">sem foto</span>;
  return (
    <a href={item.fotoUrl} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-primary underline">
      Ver recibo
    </a>
  );
}

function TabelaDoExtrato({ extrato }: { readonly extrato: ExtratoDeDespesas }) {
  return (
    <table className="w-full border-collapse text-sm">
      <caption className="sr-only">Despesas repassadas em {extrato.competencia}</caption>
      <thead>
        <tr className="bg-secondary text-left text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          <th scope="col" className="px-3 py-2">
            Data
          </th>
          <th scope="col" className="px-3 py-2">
            Visita
          </th>
          <th scope="col" className="px-3 py-2">
            Tipo
          </th>
          <th scope="col" className="px-3 py-2">
            Recibo
          </th>
          <th scope="col" className="px-3 py-2 text-right">
            Valor
          </th>
        </tr>
      </thead>
      <tbody>
        {extrato.itens.map((item) => (
          <tr key={item.id} className="border-t border-border">
            <td className="px-3 py-2 tabular-nums">{item.data}</td>
            <td className="px-3 py-2">{item.visita}</td>
            <td className="px-3 py-2">{item.tipo}</td>
            <td className="px-3 py-2">
              <FotoDoRecibo item={item} />
            </td>
            <td className="px-3 py-2 text-right font-semibold tabular-nums">{textoEmReais(item.valor)}</td>
          </tr>
        ))}
        <tr className="border-t-2 border-foreground">
          <th scope="row" colSpan={4} className="px-3 py-2 text-left text-sm font-semibold">
            Total repassado
          </th>
          <td className="px-3 py-2 text-right font-semibold tabular-nums">{textoEmReais(extrato.total)}</td>
        </tr>
      </tbody>
    </table>
  );
}

function CorpoDoExtrato() {
  const { exemplos, gestao } = useCasosDeUso();
  const { fazenda } = usePermissoes();
  const hoje = gestao.hoje();
  const [competencia, setCompetencia] = useState(() => mesDe(hoje));
  const ler = useCallback(
    () => exemplos.fazenda.lerExtratoDeDespesas(fazenda.fazendaId, competencia),
    [exemplos.fazenda, fazenda.fazendaId, competencia],
  );
  const leitura = useLeitura(ler);
  return (
    <MolduraDaPagina>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <CabecalhoDaPagina sobretitulo={`${fazenda.nome} · Acompanhamento`} titulo="Despesas e reembolso">
          O que o consultor repassou para a fazenda, mês a mês, com o recibo e o PDF.
        </CabecalhoDaPagina>
        <div className="w-56">
          <Escolha rotulo="Competência" valor={competencia} opcoes={mesesRecentes(hoje)} aoMudar={setCompetencia} />
        </div>
      </div>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo o extrato de despesas…">
        {(lido) => {
          if (lido.origem === 'exemplo') {
            return (
              <>
                <SeloDeExemplo />
                <ConteudoDoExtrato extrato={lido.conteudo} />
              </>
            );
          }
          return <ConteudoDoExtrato extrato={lido.conteudo} />;
        }}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}

function ConteudoDoExtrato({ extrato }: { readonly extrato: ExtratoDeDespesas }) {
  if (extrato.itens.length === 0) {
    return (
      <Vazio titulo="Sem extrato neste mês">
        Nenhuma parte de despesa foi repassada ao cliente em {extrato.competencia}. Quando o consultor repassar, o
        extrato aparece aqui.
      </Vazio>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-card p-4">
        <span className="flex items-center gap-2 text-sm text-foreground">
          <Receipt aria-hidden="true" className="size-4" />
          {extrato.cliente} · {extrato.competencia}
        </span>
        {extrato.documentoUrl === null ? (
          <span className="text-[13px] text-muted-foreground">O PDF deste mês ainda não foi gerado.</span>
        ) : (
          <a
            href={extrato.documentoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 border border-input bg-card px-4 text-sm font-medium text-foreground"
          >
            <FileDown aria-hidden="true" className="size-4" />
            Baixar o PDF do extrato
          </a>
        )}
      </div>
      <TabelaDoExtrato extrato={extrato} />
    </>
  );
}

export function TelaDespesasDaFazenda() {
  const { vePreco } = usePermissoes();
  return vePreco ? <CorpoDoExtrato /> : <SemAcessoAosValores />;
}
