import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { MotivoDaDecisao, textoEmReais, textoDoNumero, type SituacaoDoEnvio } from '../../comum';
import type { ComprovanteDaDespesa, DespesaDoConsultor, ItemDaDespesa } from '../tiposDasAprovacoes.ts';

const COMPROVANTE: Readonly<
  Record<ComprovanteDaDespesa, { readonly estado: 'ok' | 'warning' | 'info'; readonly palavra: string }>
> = {
  recibo: { estado: 'ok', palavra: 'Recibo' },
  sem_comprovante: { estado: 'warning', palavra: 'Sem comprovante' },
  odometro: { estado: 'info', palavra: 'Odômetro' },
};

function Total({ itens }: { readonly itens: ReadonlyArray<ItemDaDespesa> }) {
  const valor = itens.reduce((soma, item) => soma + (item.valor ?? 0), 0);
  const km = itens.reduce((soma, item) => soma + (item.km ?? 0), 0);
  return (
    <p className="text-sm text-muted-foreground">
      {textoDoNumero(itens.length)} item(ns) · {textoDoNumero(km)} km ·{' '}
      <span className="font-semibold text-foreground tabular-nums">{textoEmReais(valor)}</span>
    </p>
  );
}

function DetalheDoKm({ item }: { readonly item: ItemDaDespesa }) {
  if (item.km === null) return null;
  const estimado = item.origemDoKm === 'estimado';
  return (
    <span className="text-[13px] leading-4 text-muted-foreground">
      Km: {estimado ? '≈ ' : ''}
      {textoDoNumero(item.km)} km
      {item.valorPorKm === null ? ' · sem valor por km' : ` × ${textoEmReais(item.valorPorKm)}`}
      {estimado ? ' · falta foto do odômetro' : ''}
    </span>
  );
}

function Rateio({ item }: { readonly item: ItemDaDespesa }) {
  if (item.partes.length === 0) {
    return <span className="text-[13px] leading-4 text-muted-foreground">Sem rateio: uma parte só</span>;
  }
  return (
    <ul className="flex flex-col gap-0.5 text-[13px] leading-4 text-muted-foreground">
      {item.partes.map((parte) => (
        <li key={`${item.id}-${parte.cliente}`}>
          {parte.cliente}: {textoEmReais(parte.valor)} · {parte.repassar ? 'repassado' : 'absorvido pela Máxima'}
        </li>
      ))}
    </ul>
  );
}

function FotoDoComprovante({ item }: { readonly item: ItemDaDespesa }) {
  if (item.fotoUrl === null) return null;
  return (
    <a href={item.fotoUrl} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-primary underline">
      {item.comprovante === 'odometro' ? 'Ver foto do odômetro' : 'Ver recibo'}
    </a>
  );
}

function LinhaDoItem(props: {
  readonly item: ItemDaDespesa;
  readonly aoAprovar: () => void;
  readonly aoRecusar: () => void;
}) {
  const { item } = props;
  const comprovante = COMPROVANTE[item.comprovante];
  return (
    <li className="flex flex-col gap-2 border-t border-border py-3 first:border-t-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-medium text-foreground">
            {item.item} · {item.categoria}
          </span>
          <span className="text-[13px] leading-4 text-muted-foreground">
            {item.fazenda} · {item.dia}
          </span>
          <DetalheDoKm item={item} />
          {item.motivoSemComprovante === null ? null : (
            <span className="text-[13px] leading-4 text-muted-foreground">
              Motivo de não ter comprovante: {item.motivoSemComprovante}
            </span>
          )}
          <Rateio item={item} />
        </span>
        <span className="flex flex-wrap items-center gap-3">
          <SeloDeStatus estado={comprovante.estado} palavra={comprovante.palavra} />
          <FotoDoComprovante item={item} />
          <span className="font-semibold tabular-nums">
            {item.valor === null ? <span className="text-muted-foreground">sem base</span> : textoEmReais(item.valor)}
          </span>
        </span>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Botao variante="secundario" onClick={props.aoRecusar}>
          Recusar item
        </Botao>
        <Botao onClick={props.aoAprovar}>Aprovar item</Botao>
      </div>
    </li>
  );
}

export function PainelDeDespesas(props: {
  readonly despesa: DespesaDoConsultor;
  readonly situacao: SituacaoDoEnvio;
  readonly aoDecidir: (item: ItemDaDespesa, tipo: 'aprovar' | 'recusar', motivo?: string) => void;
}) {
  const { despesa } = props;
  const [recusando, setRecusando] = useState<ItemDaDespesa | null>(null);
  return (
    <article className="flex flex-col gap-3 border border-border bg-card p-4 md:p-5">
      <h2 className="font-display text-titulo-2 font-semibold">
        {despesa.consultor} · {despesa.mes}
      </h2>
      <Total itens={despesa.itens} />
      <ul aria-label={`Despesas enviadas de ${despesa.consultor}`}>
        {despesa.itens.map((item) => (
          <LinhaDoItem
            key={item.id}
            item={item}
            aoAprovar={() => {
              props.aoDecidir(item, 'aprovar');
            }}
            aoRecusar={() => {
              setRecusando(item);
            }}
          />
        ))}
      </ul>
      {recusando === null ? null : (
        <MotivoDaDecisao
          titulo={`Recusar em ${despesa.consultor}`}
          rotulo="Motivo para o consultor"
          confirmar="Recusar a despesa"
          situacao={props.situacao}
          aoConfirmar={(motivo) => {
            props.aoDecidir(recusando, 'recusar', motivo);
            setRecusando(null);
          }}
          aoFechar={() => {
            setRecusando(null);
          }}
        />
      )}
    </article>
  );
}
