import type {
  DadosDosDetalhesDeLoteDaTelaDeRebanho,
  DetalheDoLoteDaTelaDeRebanho,
  LoteDaTelaDeRebanho,
} from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Link, useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda, FalhaDaLeitura } from '../../carteira/index.ts';
import { AvisoDeDadosDeExemplo, CabecalhoDaAba, MolduraDaAba, useDadosDaTela } from '../../cliente/index.ts';
import {
  CochosDoLote,
  ComposicaoDoLote,
  GmdDoLote,
  IndicadoresDoLote,
  LinhaDoTempoDoLote,
} from '../componentes/SecoesDoLote.tsx';
import { SeloDoLote } from '../componentes/SeloDoLote.tsx';
import { useAcoesDoLote, type AcaoDoLote } from '../componentes/useAcoesDoLote.tsx';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-211' as const;

function CabecalhoDoLote(props: {
  readonly lote: LoteDaTelaDeRebanho;
  readonly detalhe: DetalheDoLoteDaTelaDeRebanho;
  readonly abrir: (acao: AcaoDoLote, lote: LoteDaTelaDeRebanho) => void;
}) {
  const { lote, abrir } = props;
  return (
    <CabecalhoDaAba
      titulo={`${lote.id} · ${lote.nome}`}
      descricao={props.detalhe.descricao}
      acoes={
        <>
          <SeloDoLote situacao={lote.situacao} />
          <Botao
            variante="secundario"
            onClick={() => {
              abrir('transferir', lote);
            }}
          >
            Transferir
          </Botao>
          <Botao
            variante="secundario"
            onClick={() => {
              abrir('morte', lote);
            }}
          >
            Registrar morte
          </Botao>
          <Botao
            variante="secundario"
            onClick={() => {
              abrir('editar', lote);
            }}
          >
            Editar
          </Botao>
          <Botao
            variante="secundario"
            className="border-destructive text-destructive"
            onClick={() => {
              abrir('encerrar', lote);
            }}
          >
            Encerrar lote
          </Botao>
          <Botao
            onClick={() => {
              abrir('pesagem', lote);
            }}
          >
            Lançar pesagem
          </Botao>
        </>
      }
    />
  );
}

function ConteudoDoLote(props: { readonly loteId: string; readonly conjunto: DadosDosDetalhesDeLoteDaTelaDeRebanho }) {
  const { aviso, simular } = useSimulacao();
  const { abrir, dialogos } = useAcoesDoLote(simular);
  const lote = props.conjunto.lotes.find((candidato) => candidato.id === props.loteId);
  const detalhe = props.conjunto.detalhes.find((candidato) => candidato.loteId === props.loteId);
  if (lote === undefined || detalhe === undefined) {
    return <p className="text-sm text-muted-foreground">Lote {props.loteId} não encontrado ou já encerrado.</p>;
  }
  return (
    <>
      <CabecalhoDoLote lote={lote} detalhe={detalhe} abrir={abrir} />
      <IndicadoresDoLote detalhe={detalhe} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <ComposicaoDoLote detalhe={detalhe} simular={simular} />
          <CochosDoLote detalhe={detalhe} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <GmdDoLote detalhe={detalhe} />
          <LinhaDoTempoDoLote detalhe={detalhe} simular={simular} />
        </div>
      </div>
      {aviso}
      {dialogos}
    </>
  );
}

export function TelaDoLote() {
  const { paginaDoCliente } = useCasosDeUso();
  const { loteId = '' } = useParams();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.detalhesDeLote);
  const { estado } = leitura;
  return (
    <MolduraDaAba>
      <Link
        to={enderecoDaFazenda(leitura.fazendaId, 'lotes')}
        className="inline-flex min-h-11 items-center text-[13px] text-primary lg:min-h-0"
      >
        ‹ Rebanho · Lotes
      </Link>
      {estado.tipo === 'carregando' ? <p role="status">Carregando…</p> : null}
      {estado.tipo === 'falhou' ? (
        <FalhaDaLeitura erro={estado.erro} oQue="o lote" aoTentarDeNovo={leitura.tentarDeNovo} />
      ) : null}
      {estado.tipo === 'pronta' ? (
        <>
          {estado.origem === 'exemplo' ? <AvisoDeDadosDeExemplo /> : null}
          <ConteudoDoLote loteId={loteId} conjunto={estado.conteudo} />
        </>
      ) : null}
    </MolduraDaAba>
  );
}
