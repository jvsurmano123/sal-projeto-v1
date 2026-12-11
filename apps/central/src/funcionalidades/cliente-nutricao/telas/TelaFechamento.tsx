import type {
  CategoriaDoFechamentoDaTelaDeNutricao,
  DadosDoFechamentoDaTelaDeNutricao,
  SugestaoDeAjusteDaTelaDeNutricao,
} from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba } from '../../cliente/index.ts';
import { BarraDoFechamento } from '../componentes/BarraDoFechamento.tsx';
import { DialogosDoDocumento, type EtapaDoDocumento } from '../componentes/documento/DialogosDoDocumento.tsx';
import { GraficoRealAlvo } from '../componentes/GraficoRealAlvo.tsx';
import { IndicadoresDoFechamento } from '../componentes/IndicadoresDoFechamento.tsx';
import { ListaDoFechamento } from '../componentes/ListaDoFechamento.tsx';
import { SugestaoDeAjuste } from '../componentes/SugestaoDeAjuste.tsx';
import { TabelaDoFechamento } from '../componentes/TabelaDoFechamento.tsx';
import { montarPedidoDePublicacao } from '../conteudoDoFechamento.ts';
import { useFechamentoDoMes, type PedidoDePublicacao } from '../dados/useFechamentoDoMes.ts';
import { useFormulaDaFazenda } from '../dados/useFormulaDaFazenda.ts';

export const prancheta = 'T-221' as const;

type DecisaoDaSugestao = 'aceita' | 'recusada';

function contextoDaSugestao(
  conteudo: DadosDoFechamentoDaTelaDeNutricao,
  fazendaId: string,
  painel: ReturnType<typeof usePainelDoFechamento>,
): ContextoDaSugestao {
  return {
    sugestao: conteudo.sugestao,
    categoria: categoriaDaSugestao(conteudo),
    formula: painel.formula,
    fazendaId,
    avisar: painel.setErroLocal,
  };
}

type ContextoDaSugestao = {
  readonly sugestao: SugestaoDeAjusteDaTelaDeNutricao | null;
  readonly categoria: CategoriaDoFechamentoDaTelaDeNutricao | undefined;
  readonly formula: ReturnType<typeof useFormulaDaFazenda>;
  readonly fazendaId: string;
  readonly avisar: (erro: string | null) => void;
};

async function decidirSugestao(contexto: ContextoDaSugestao, decisao: DecisaoDaSugestao): Promise<boolean> {
  const { sugestao, categoria } = contexto;
  if (sugestao === null) return false;
  if (categoria === undefined || categoria.suplementoId === null) {
    contexto.avisar('A sugestão não tem suplemento vinculado para ajustar a fórmula.');
    return false;
  }
  contexto.avisar(null);
  return contexto.formula.decidirSugestao({
    fazendaId: contexto.fazendaId,
    suplementoId: categoria.suplementoId,
    decisao,
    versaoEsperada: sugestao.versaoNova - 1,
    sugestao: { ...sugestao, ingredientes: sugestao.ingredientes.map((ingrediente) => ({ ...ingrediente })) },
  });
}

function categoriaDaSugestao(conteudo: DadosDoFechamentoDaTelaDeNutricao) {
  return conteudo.categorias.find((categoria) => categoria.id === conteudo.sugestao?.categoriaId);
}

function CorpoDoFechamento(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly abertas: readonly string[];
  readonly alternar: (id: string) => void;
  readonly formula: ReturnType<typeof useFormulaDaFazenda>;
  readonly aoDecidirSugestao: (decisao: DecisaoDaSugestao) => Promise<boolean>;
}) {
  const { conteudo } = props;
  const sugestao = conteudo.sugestao;
  const categoria = categoriaDaSugestao(conteudo);
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
      <div className="flex flex-col">
        <TabelaDoFechamento
          conteudo={conteudo}
          fazendaId={props.fazendaId}
          abertas={props.abertas}
          alternar={props.alternar}
        />
        <ListaDoFechamento
          conteudo={conteudo}
          fazendaId={props.fazendaId}
          abertas={props.abertas}
          alternar={props.alternar}
        />
      </div>
      <div className="flex flex-col gap-5">
        <GraficoRealAlvo conteudo={conteudo} />
        {sugestao === null || categoria === undefined ? null : (
          <SugestaoDeAjuste
            sugestao={sugestao}
            categoria={categoria}
            gravando={props.formula.gravando}
            aoDecidir={props.aoDecidirSugestao}
          />
        )}
      </div>
    </div>
  );
}

function usePainelDoFechamento(conteudo: DadosDoFechamentoDaTelaDeNutricao, aoAtualizar: () => void) {
  const formula = useFormulaDaFazenda(aoAtualizar);
  const [abertas, setAbertas] = useState<readonly string[]>(['garrote']);
  const [etapa, setEtapa] = useState<EtapaDoDocumento>('nenhuma');
  const [comentario, setComentario] = useState(conteudo.documento.comentarioInicial);
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const alternar = (id: string) => {
    setAbertas((atuais) => (atuais.includes(id) ? atuais.filter((item) => item !== id) : [...atuais, id]));
  };
  return {
    formula,
    abertas,
    etapa,
    comentario,
    setEtapa,
    setComentario,
    alternar,
    setErroLocal,
    erro: erroLocal ?? formula.erro,
  };
}

function ComentarioDaConsultora(props: { readonly valor: string; readonly aoMudar: (valor: string) => void }) {
  return (
    <label className="flex flex-col gap-2 text-sm leading-5 font-semibold text-foreground">
      Comentário da consultora (vai no PDF)
      <textarea
        rows={4}
        value={props.valor}
        placeholder="Escreva o que o cliente precisa saber sobre este mês…"
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className="border border-input bg-card px-3 py-2 text-sm leading-5 font-normal text-foreground"
      />
    </label>
  );
}

function AvisoDoPan(props: { readonly aviso: string | null | undefined }) {
  if (props.aviso === null || props.aviso === undefined) return null;
  return (
    <p role="status" className="border-l-3 border-status-warning bg-status-warning-soft px-4 py-3 text-sm leading-5">
      {props.aviso}
    </p>
  );
}

function Alerta(props: { readonly mensagem: string | null }) {
  if (props.mensagem === null) return null;
  return (
    <p role="alert" className="text-sm leading-5 font-medium text-destructive">
      {props.mensagem}
    </p>
  );
}

function Fechamento(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly gravando: 'sim' | 'nao';
  readonly erro: string | null;
  readonly aoAtualizar: () => void;
  readonly aoRecalcular: () => void;
  readonly aoEscolherMes: (mes: { readonly ano: number; readonly mes: number }) => void;
  readonly aoPublicar: (pedido: PedidoDePublicacao) => Promise<boolean>;
}) {
  const { conteudo, fazendaId } = props;
  const painel = usePainelDoFechamento(conteudo, props.aoAtualizar);
  const erroVisivel = painel.erro ?? props.erro;
  return (
    <>
      <BarraDoFechamento
        conteudo={conteudo}
        gravando={props.gravando}
        aoRecalcular={props.aoRecalcular}
        aoEscolherMes={props.aoEscolherMes}
        aoAbrirHistorico={() => {
          painel.setEtapa('historico');
        }}
        aoEntregar={() => {
          painel.setEtapa('publicar');
        }}
      />
      <AvisoDoPan aviso={conteudo.avisoDoPan} />
      <IndicadoresDoFechamento conteudo={conteudo} fazendaId={fazendaId} />
      <CorpoDoFechamento
        conteudo={conteudo}
        fazendaId={fazendaId}
        abertas={painel.abertas}
        alternar={painel.alternar}
        formula={painel.formula}
        aoDecidirSugestao={(decisao) => decidirSugestao(contextoDaSugestao(conteudo, fazendaId, painel), decisao)}
      />
      <ComentarioDaConsultora valor={painel.comentario} aoMudar={painel.setComentario} />
      <Alerta mensagem={erroVisivel} />
      <DialogosDoDocumento
        etapa={painel.etapa}
        documento={conteudo.documento}
        gravando={props.gravando}
        erro={props.erro}
        aoIrPara={painel.setEtapa}
        aoPublicar={() => props.aoPublicar(montarPedidoDePublicacao(conteudo, painel.comentario))}
        aoConcluirEntrega={props.aoAtualizar}
      />
    </>
  );
}

export function TelaFechamento() {
  const { paginaDoCliente } = useCasosDeUso();
  const { leitura, escolherMes, publicar, gravando, erro } = useFechamentoDoMes(paginaDoCliente.nutricao.fechamento);
  return (
    <PaginaDaAba titulo="Fechamento de consumo" leitura={leitura}>
      {(conteudo) => (
        <Fechamento
          conteudo={conteudo}
          fazendaId={leitura.fazendaId}
          gravando={gravando}
          erro={erro}
          aoAtualizar={leitura.tentarDeNovo}
          aoRecalcular={leitura.tentarDeNovo}
          aoEscolherMes={escolherMes}
          aoPublicar={publicar}
        />
      )}
    </PaginaDaAba>
  );
}
