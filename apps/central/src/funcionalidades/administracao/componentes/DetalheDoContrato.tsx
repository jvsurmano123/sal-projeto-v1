import type { ContratoLido, FazendaDaCarteira } from '@central/aplicacao';
import { Botao } from '@central/ui';
import type { ReactNode } from 'react';
import { Gaveta, textoDoDia, textoEmReais } from '../../comum';
import { nomeDoCliente } from '../contratos.ts';
import { ROTULO_DA_FREQUENCIA, ROTULO_DA_RENOVACAO } from '../textos.ts';
import { HistoricoDoContrato } from './HistoricoDoContrato.tsx';
import { useVisaoDoValor, type VisaoDoValor } from '../valorSoDaDiretoria.ts';
import { SeloDaRenovacao } from './SeloDaRenovacao.tsx';

function Item({ rotulo, children }: { readonly rotulo: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs leading-4 font-semibold text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm leading-5 text-foreground">{children}</dd>
    </div>
  );
}

type Acoes = {
  readonly aoEditar: () => void;
  readonly aoRenovar: () => void;
  readonly aoReajustar: () => void;
};

function AcoesDoContrato(props: Acoes & { readonly visao: VisaoDoValor }) {
  return (
    <>
      <Botao variante="secundario" onClick={props.aoEditar}>
        Editar contrato
      </Botao>
      {props.visao === 'com_valor' ? (
        <Botao variante="secundario" onClick={props.aoReajustar}>
          Reajustar valor
        </Botao>
      ) : null}
      <Botao variante="secundario" onClick={props.aoRenovar}>
        Registrar renovação
      </Botao>
    </>
  );
}

export function DetalheDoContrato(
  props: Acoes & {
    readonly contrato: ContratoLido;
    readonly fazendas: ReadonlyArray<FazendaDaCarteira>;
    readonly hoje: string;
    readonly diasDoAviso: number | null;
    readonly aoFechar: () => void;
  },
) {
  const { contrato, fazendas } = props;
  const visao = useVisaoDoValor();
  return (
    <Gaveta
      titulo={nomeDoCliente(fazendas, contrato.clienteId)}
      aoFechar={props.aoFechar}
      rodape={contrato.situacao === 'vigente' ? <AcoesDoContrato {...props} visao={visao} /> : undefined}
    >
      <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Contrato · um por cliente
      </p>
      <SeloDaRenovacao contrato={contrato} hoje={props.hoje} diasDoAviso={props.diasDoAviso} />
      <dl className="flex flex-col gap-4">
        <Item rotulo="Vigência">
          {textoDoDia(contrato.inicio)} a {textoDoDia(contrato.fim)} ·{' '}
          {ROTULO_DA_RENOVACAO[contrato.renovacao].toLowerCase()}
        </Item>
        {visao === 'com_valor' ? (
          <Item rotulo="Mensalidade vigente">
            {contrato.mensalidade === null ? 'sem valor' : `${textoEmReais(contrato.mensalidade)} por mês`}
          </Item>
        ) : null}
        <Item rotulo="Fazendas e visitas">
          {contrato.fazendas.map(({ fazendaId, frequencia }) => (
            <span key={fazendaId} className="block">
              {fazendas.find((fazenda) => fazenda.fazendaId === fazendaId)?.nome ?? 'Fazenda'}:{' '}
              {ROTULO_DA_FREQUENCIA[frequencia].toLowerCase()}
            </span>
          ))}
        </Item>
      </dl>
      <HistoricoDoContrato contrato={contrato} hoje={props.hoje} visao={visao} />
    </Gaveta>
  );
}
