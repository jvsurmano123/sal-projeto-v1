import type { LoteDaTelaDeRebanho } from '@central/aplicacao';
import { Botao, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { AcaoDoLote } from './useAcoesDoLote.tsx';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { decimal, inteiro, somar } from './formatar.ts';
import { SeloDoLote } from './SeloDoLote.tsx';

type Abrir = (acao: AcaoDoLote, lote: LoteDaTelaDeRebanho) => void;

export function textoDaUa(lote: LoteDaTelaDeRebanho) {
  return `${lote.uaEstimada === 'sim' ? '≈ ' : ''}${inteiro(lote.ua)}`;
}

function textoDoPeso(lote: LoteDaTelaDeRebanho) {
  if (lote.pesoKg === null) return <span className="text-muted-foreground">sem pesagem</span>;
  return `${inteiro(lote.pesoKg)} kg · ${lote.pesagemEm ?? ''}`;
}

function textoDoSuplemento(lote: LoteDaTelaDeRebanho) {
  return lote.suplemento ?? <span className="text-muted-foreground">sem plano no PAN</span>;
}

function AcoesDaLinha({ lote, abrir }: { readonly lote: LoteDaTelaDeRebanho; readonly abrir: Abrir }) {
  if (lote.situacao === 'nao-enviado') return <span className="text-muted-foreground">bloqueadas</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <Botao
        variante="texto"
        onClick={() => {
          abrir('editar', lote);
        }}
      >
        Editar
      </Botao>
      <Botao
        variante="texto"
        aria-label={`Mais ações do lote ${lote.id}`}
        onClick={() => {
          abrir('mais', lote);
        }}
      >
        ⋯
      </Botao>
    </span>
  );
}

function colunas(fazendaId: string, abrir: Abrir): readonly ColunaDaTabela<LoteDaTelaDeRebanho>[] {
  return [
    { id: 'codigo', titulo: 'Código', tipo: 'texto', celula: (lote) => lote.id, ordenarPor: (lote) => lote.id },
    {
      id: 'lote',
      titulo: 'Lote',
      tipo: 'texto',
      celula: (lote) => (
        <Link
          to={`${enderecoDaFazenda(fazendaId, 'lotes')}/${lote.id}`}
          className="font-semibold text-foreground hover:underline"
        >
          {lote.nome}
        </Link>
      ),
      ordenarPor: (lote) => lote.nome,
    },
    { id: 'local', titulo: 'Local', tipo: 'texto', celula: (lote) => `${lote.retiro} · ${lote.pasto}` },
    { id: 'composicao', titulo: 'Composição', tipo: 'texto', celula: (lote) => lote.composicao },
    {
      id: 'cabecas',
      titulo: 'Cabeças',
      tipo: 'numero',
      celula: (lote) => inteiro(lote.cabecas),
      ordenarPor: (lote) => lote.cabecas,
    },
    { id: 'ua', titulo: 'UA', tipo: 'numero', celula: textoDaUa, ordenarPor: (lote) => lote.ua },
    { id: 'peso', titulo: 'Peso · pesagem', tipo: 'numero', celula: textoDoPeso },
    { id: 'suplemento', titulo: 'Suplemento', tipo: 'texto', celula: textoDoSuplemento },
    {
      id: 'meta',
      titulo: 'Meta g',
      tipo: 'numero',
      celula: (lote) => (lote.metaGramas === null ? '—' : inteiro(lote.metaGramas)),
    },
    { id: 'situacao', titulo: 'Situação', tipo: 'texto', celula: (lote) => <SeloDoLote situacao={lote.situacao} /> },
    { id: 'acoes', titulo: 'Ações', tipo: 'texto', celula: (lote) => <AcoesDaLinha lote={lote} abrir={abrir} /> },
  ];
}

export function TabelaDosLotes(props: {
  readonly fazendaId: string;
  readonly lotes: readonly LoteDaTelaDeRebanho[];
  readonly abrir: Abrir;
  readonly acoes: ReactNode;
}) {
  return (
    <TabelaDensa
      rotulo="Lotes"
      colunas={colunas(props.fazendaId, props.abrir)}
      linhas={props.lotes}
      chaveDaLinha={(lote) => lote.id}
      busca={{ rotulo: 'Buscar por código ou nome', textoDaLinha: (lote) => `${lote.id} ${lote.nome}` }}
      contador={(linhas) =>
        `${String(linhas.length)} lotes · ${inteiro(somar(linhas.map((lote) => lote.cabecas)))} cab`
      }
      vazio="Nenhum lote com esses filtros."
      total={(linhas) => ({
        lote: `${String(linhas.length)} lotes`,
        cabecas: inteiro(somar(linhas.map((lote) => lote.cabecas))),
        ua: `${linhas.some((lote) => lote.uaEstimada === 'sim') ? '≈ ' : ''}${inteiro(somar(linhas.map((lote) => lote.ua)))}`,
      })}
      acoes={props.acoes}
    />
  );
}

export function CartoesDosLotes(props: { readonly fazendaId: string; readonly lotes: readonly LoteDaTelaDeRebanho[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {props.lotes.map((lote) => (
        <li key={lote.id} className="flex flex-col gap-2 border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`${enderecoDaFazenda(props.fazendaId, 'lotes')}/${lote.id}`}
              className="flex min-h-11 items-center text-base font-semibold text-foreground"
            >
              {lote.id} · {lote.nome}
            </Link>
            <SeloDoLote situacao={lote.situacao} />
          </div>
          <p className="text-sm leading-5 text-muted-foreground">
            {lote.retiro} · {lote.pasto} · {inteiro(lote.cabecas)} cab · {textoDaUa(lote)} UA
          </p>
          <p className="text-sm leading-5 text-foreground">
            {lote.pesoKg === null ? 'sem pesagem' : `${decimal(lote.pesoKg, 0)} kg · ${lote.pesagemEm ?? ''}`} ·{' '}
            {lote.suplemento ?? 'sem plano no PAN'}
          </p>
        </li>
      ))}
    </ul>
  );
}
