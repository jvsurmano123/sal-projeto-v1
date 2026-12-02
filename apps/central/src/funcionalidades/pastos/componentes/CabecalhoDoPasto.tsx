import type { PastoDaLista } from '@central/aplicacao';
import type { Epoca } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { Lock } from 'lucide-react';
import { Link } from 'react-router';
import { ID_DO_FORMULARIO_DA_VEDACAO } from './SecaoDaVedacao.tsx';
import { SeloDaFaixa } from './SeloDaLotacao.tsx';
import { diaEMes, numero, percentual } from './formatos.ts';
import { nomeDaEpoca } from './textos.ts';

function SeloDoCabecalho({ pasto, epoca }: { readonly pasto: PastoDaLista; readonly epoca: Epoca }) {
  const { lotacao } = pasto;
  if (lotacao.situacao === 'sem_parametros') return <SeloDeStatus estado="estimated" palavra="A revisar" />;
  switch (lotacao.lotacao.situacao) {
    case 'vedado':
      return (
        <SeloDeStatus
          estado="offline"
          icone={Lock}
          palavra={pasto.vedadoAte === undefined ? 'Vedado' : `Vedado até ${diaEMes(pasto.vedadoAte)}`}
        />
      );
    case 'vazio':
      return null;
    case 'ocupado':
      return (
        <SeloDaFaixa
          classificacao={lotacao.lotacao.classificacao}
          relacao={lotacao.lotacao.relacao}
          complemento={` nas ${nomeDaEpoca(epoca)}`}
        />
      );
  }
}

function resumoDoPasto(pasto: PastoDaLista): string {
  const partes = [
    pasto.forrageira?.nome ?? 'sem forrageira',
    `${numero(pasto.areaFormada, 1)} ha formados`,
    pasto.cadastro === undefined
      ? 'área efetiva a revisar'
      : `área efetiva ${percentual(pasto.cadastro.fracaoDeAreaEfetiva)} = ${numero(pasto.areaFormada * pasto.cadastro.fracaoDeAreaEfetiva, 1)} ha`,
    ...pasto.lotes.map((lote) => `lote ${lote.nome}, ${numero(lote.cabecas)} cab`),
  ];
  return partes.join(' · ');
}

export function CabecalhoDoPasto(props: {
  readonly pasto: PastoDaLista;
  readonly retiro: string;
  readonly epoca: Epoca;
  readonly enderecoDosPastos: string;
  readonly salvamento: 'parado' | 'salvando';
  readonly aoSalvar: () => void;
}) {
  const { pasto } = props;
  return (
    <header className="flex items-end justify-between gap-6">
      <div className="flex flex-col gap-1.5">
        <nav aria-label="Trilha do pasto" className="text-[13px] leading-4 text-muted-foreground">
          <Link to={props.enderecoDosPastos} className="font-medium text-primary hover:underline">
            Pastos
          </Link>{' '}
          / Retiro {props.retiro}
        </nav>
        <div className="flex items-center gap-3">
          <h2 className="font-display text-titulo-1 font-semibold text-foreground">{pasto.nome}</h2>
          <SeloDoCabecalho pasto={pasto} epoca={props.epoca} />
        </div>
        <p className="text-sm leading-[18px] text-muted-foreground tabular-nums">{resumoDoPasto(pasto)}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Botao variante="secundario" type="submit" form={ID_DO_FORMULARIO_DA_VEDACAO}>
          <Lock aria-hidden="true" className="size-4" />
          Vedar pasto
        </Botao>
        <Botao carregando={props.salvamento === 'salvando'} textoCarregando="Salvando…" onClick={props.aoSalvar}>
          Salvar alterações
        </Botao>
      </div>
    </header>
  );
}
