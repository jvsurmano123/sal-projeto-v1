import type {
  DadosDosDetalhesDeLoteDaTelaDeRebanho,
  DetalheDoLoteDaTelaDeRebanho,
  LoteDaTelaDeRebanho,
} from '@central/aplicacao';
import { Link, useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda, FalhaDaLeitura } from '../../carteira/index.ts';
import { AvisoDeDadosDeExemplo, CabecalhoDaAba, MolduraDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoDeRegra } from '../../comum';
import {
  CochosDoLote,
  ComposicaoDoLote,
  GmdDoLote,
  IndicadoresDoLote,
  LinhaDoTempoDoLote,
} from '../componentes/SecoesDoLote.tsx';
import { SeloDoLote } from '../componentes/SeloDoLote.tsx';

export const prancheta = 'T-211' as const;

export const TITULO_DO_AVISO_DO_LOTE = 'Quem lança o rebanho é a fazenda';
export const TEXTO_DO_AVISO_DO_LOTE =
  'Transferência, morte e pesagem são lançadas pela fazenda, no campo ou no app da fazenda. Aqui a equipe Máxima acompanha os números do lote e planeja.';

function CabecalhoDoLote(props: {
  readonly lote: LoteDaTelaDeRebanho;
  readonly detalhe: DetalheDoLoteDaTelaDeRebanho;
}) {
  const { lote } = props;
  return (
    <CabecalhoDaAba
      titulo={`${lote.id} · ${lote.nome}`}
      descricao={props.detalhe.descricao}
      acoes={<SeloDoLote situacao={lote.situacao} />}
    />
  );
}

function ConteudoDoLote(props: { readonly loteId: string; readonly conjunto: DadosDosDetalhesDeLoteDaTelaDeRebanho }) {
  const lote = props.conjunto.lotes.find((candidato) => candidato.id === props.loteId);
  const detalhe = props.conjunto.detalhes.find((candidato) => candidato.loteId === props.loteId);
  if (lote === undefined || detalhe === undefined) {
    return <p className="text-sm text-muted-foreground">Lote {props.loteId} não encontrado ou já encerrado.</p>;
  }
  return (
    <>
      <CabecalhoDoLote lote={lote} detalhe={detalhe} />
      <AvisoDeRegra titulo={TITULO_DO_AVISO_DO_LOTE} texto={TEXTO_DO_AVISO_DO_LOTE} />
      <IndicadoresDoLote detalhe={detalhe} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <ComposicaoDoLote detalhe={detalhe} />
          <CochosDoLote detalhe={detalhe} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <GmdDoLote detalhe={detalhe} />
          <LinhaDoTempoDoLote detalhe={detalhe} />
        </div>
      </div>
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
