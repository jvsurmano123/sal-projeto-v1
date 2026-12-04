import type { EntregaFeita, PedidoDeEntrega } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useId, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { AvisoDaTela, MolduraDaPagina, TelaSemPermissao } from '../../casca';
import { DOCUMENTOS_ENTREGAVEIS, tituloDaEntrega, type AbaEntregavel, type DocumentoDaEntrega } from '../caminhos.ts';
import { AprovacaoDoDocumento } from '../componentes/AprovacaoDoDocumento.tsx';
import { MiniaturaDaEntrega } from '../componentes/MiniaturaDaEntrega.tsx';
import { PreviaDoPdf, SituacaoDaEntrega } from '../componentes/SituacaoDaEntrega.tsx';
import { useEntregaDoDocumento } from '../dados/useEntregaDoDocumento.ts';
import { mensagemDaFalha } from '../textos.ts';

export const prancheta = 'T-293' as const;

const NUMERO_POSITIVO = /^[1-9]\d*$/;

function numeroOuNulo(texto: string | null | undefined): number | null {
  return texto !== null && texto !== undefined && NUMERO_POSITIVO.test(texto) ? Number(texto) : null;
}

function documentoDa(aba: AbaEntregavel): DocumentoDaEntrega {
  return DOCUMENTOS_ENTREGAVEIS.find((documento) => documento.aba === aba) ?? DOCUMENTOS_ENTREGAVEIS[0];
}

function usePedidoDaRota(documento: DocumentoDaEntrega): PedidoDeEntrega | null {
  const { fazendaId = '', versao } = useParams();
  const [busca] = useSearchParams();
  const numero = numeroOuNulo(versao);
  const ano = documento.tipo === 'carga_suporte' ? null : numeroOuNulo(busca.get('ano'));
  return useMemo((): PedidoDeEntrega | null => {
    if (numero === null) return null;
    if (documento.tipo === 'carga_suporte') return { fazendaId, tipo: documento.tipo, ano: null, versao: numero };
    return ano === null ? null : { fazendaId, tipo: documento.tipo, ano, versao: numero };
  }, [fazendaId, documento.tipo, ano, numero]);
}

export function TelaEntregarDocumento({ aba }: { readonly aba: AbaEntregavel }) {
  const documento = documentoDa(aba);
  const pedido = usePedidoDaRota(documento);
  if (pedido === null) {
    return (
      <MolduraDaPagina>
        <AvisoDaTela nivel={1} titulo="Endereço da entrega incompleto">
          Abra a entrega pelo botão Entregar da barra do documento, que já informa a versão e o ano.
        </AvisoDaTela>
      </MolduraDaPagina>
    );
  }
  return <EntregaDoDocumento documento={documento} pedido={pedido} />;
}

function EntregaDoDocumento(props: { readonly documento: DocumentoDaEntrega; readonly pedido: PedidoDeEntrega }) {
  const { pedido } = props;
  const entrega = useEntregaDoDocumento(pedido);
  const titulo = tituloDaEntrega(props.documento, { numero: pedido.versao, ano: pedido.ano });
  const { resumo } = entrega;
  if (resumo.tipo === 'carregando') return <EsperaDaEntrega />;
  if (resumo.tipo === 'falhou' && resumo.falha.codigo === 'sem_permissao') {
    return (
      <TelaSemPermissao titulo="Você não entrega este documento">
        {mensagemDaFalha(resumo.falha, pedido.versao)}
      </TelaSemPermissao>
    );
  }
  if (resumo.tipo === 'falhou') {
    return (
      <MolduraDaPagina>
        <AvisoDaTela
          nivel={1}
          titulo="Não foi possível abrir a entrega"
          acoes={
            <Botao variante="secundario" onClick={entrega.tentarDeNovo}>
              Tentar de novo
            </Botao>
          }
        >
          {mensagemDaFalha(resumo.falha, pedido.versao)}
        </AvisoDaTela>
      </MolduraDaPagina>
    );
  }
  return <PainelDaEntrega titulo={titulo} pedido={pedido} entrega={entrega} resumo={resumo.resumo} />;
}

function EsperaDaEntrega() {
  return (
    <div role="status" aria-busy="true" className="flex gap-6 px-12 py-8">
      <span className="sr-only">Abrindo a entrega…</span>
      <span
        aria-hidden="true"
        className="h-80 w-60 animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none"
      />
      <span
        aria-hidden="true"
        className="h-40 grow animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none"
      />
    </div>
  );
}

type PropsDoPainel = {
  readonly titulo: string;
  readonly pedido: PedidoDeEntrega;
  readonly entrega: ReturnType<typeof useEntregaDoDocumento>;
  readonly resumo: Parameters<typeof MiniaturaDaEntrega>[0]['resumo'];
};

function PainelDaEntrega({ titulo, pedido, entrega, resumo }: PropsDoPainel) {
  const versao = pedido.versao;
  const [comentario, setComentario] = useState('');
  const idDoComentario = useId();
  const texto = comentario.trim() === '' ? null : comentario.trim();
  const entregue = entrega.entrega.tipo === 'entregue' ? entrega.entrega.entrega : null;
  return (
    <div className="flex flex-col gap-6 px-12 py-8">
      <section aria-labelledby={`${idDoComentario}-titulo`} className="flex flex-col bg-card shadow-sobreposta">
        <div className="flex gap-6 p-6">
          <MiniaturaDaEntrega titulo={titulo.replace(/^Entregar /, '')} resumo={resumo} />
          <div className="flex grow flex-col gap-3">
            <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
              Entrega de consultoria
            </p>
            <h2 id={`${idDoComentario}-titulo`} className="font-display text-titulo-2 font-semibold text-foreground">
              {titulo}
            </h2>
            <label htmlFor={idDoComentario} className="text-sm leading-4.5 font-medium text-foreground">
              Comentário do consultor (vai no PDF)
            </label>
            <textarea
              id={idDoComentario}
              value={comentario}
              disabled={entregue !== null}
              onChange={(evento) => {
                setComentario(evento.target.value);
              }}
              className="h-20 resize-none rounded-none border border-input bg-card px-3 py-2.5 font-body text-sm leading-5 text-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-secondary disabled:opacity-55"
            />
            <p className="text-xs leading-4 text-muted-foreground">
              O PDF desta versão fica guardado na Central e o cliente vê só a versão entregue.
            </p>
            <SituacaoDaEntrega entrega={entrega.entrega} versao={versao} />
          </div>
        </div>
        <AcoesDaEntrega
          versao={versao}
          entrega={entrega}
          comentario={texto}
          entregue={entregue}
          nome={`${titulo}.pdf`}
        />
      </section>
      <AprovacaoDoDocumento pedido={pedido} />
      <PreviaDoPdf previa={entrega.previa} versao={versao} />
    </div>
  );
}

type PropsDasAcoes = {
  readonly versao: number;
  readonly entrega: ReturnType<typeof useEntregaDoDocumento>;
  readonly comentario: string | null;
  readonly entregue: EntregaFeita | null;
  readonly nome: string;
};

function AcoesDaEntrega({ versao, entrega, comentario, entregue, nome }: PropsDasAcoes) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 bg-secondary px-6 py-4">
      {entregue === null ? (
        <p className="mr-auto text-xs leading-4 text-muted-foreground">Baixar fica disponível depois de entregar.</p>
      ) : null}
      {entrega.falhaAoBaixar === null ? null : (
        <p role="alert" className="mr-auto text-sm leading-5 text-destructive">
          {mensagemDaFalha(entrega.falhaAoBaixar, versao)}
        </p>
      )}
      <Botao
        variante="secundario"
        carregando={entrega.previa.tipo === 'gerando'}
        textoCarregando="Gerando a prévia…"
        onClick={() => void entrega.verPrevia(comentario)}
      >
        Ver prévia
      </Botao>
      <Botao
        variante="secundario"
        disabled={entregue === null}
        onClick={() => {
          if (entregue !== null) void entrega.baixar(entregue, nome);
        }}
      >
        Baixar PDF
      </Botao>
      <Botao
        disabled={entregue !== null}
        carregando={entrega.entrega.tipo === 'entregando'}
        textoCarregando="Entregando…"
        onClick={() => void entrega.entregar(comentario)}
      >
        {`Entregar v${String(versao)}`}
      </Botao>
    </div>
  );
}
