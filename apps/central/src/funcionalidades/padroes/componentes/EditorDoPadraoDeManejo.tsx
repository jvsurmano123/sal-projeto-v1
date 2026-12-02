import type { DocumentoDoPadraoDeManejo, PadraoDeManejoInformado, VersaoPublicada } from '@central/dominio';
import { BarraDoDocumento, Botao, type AcaoEmAndamento } from '@central/ui';
import { CircleX } from 'lucide-react';
import { useState } from 'react';
import { CartaoDaOferta } from './CartaoDaOferta.tsx';
import { CartaoDasFaixas } from './CartaoDasFaixas.tsx';
import { AvisoSemSinal } from './EstadosDaTela.tsx';
import { formatarDia } from './formatos.ts';
import { mudancasDoPadrao } from './mudancasDoPadrao.ts';
import { PainelDeVersoes } from './PainelDeVersoes.tsx';
import { TabelaDasCurvas } from './TabelaDasCurvas.tsx';
import { TabelaDoTamanhoDeLote } from './TabelaDoTamanhoDeLote.tsx';
import { invalidosDoRascunho, motivoDoBloqueio, type InvalidosDoRascunho } from './validacaoDoRascunho.ts';

export type ConexaoDoEditor = 'com_sinal' | 'sem_sinal';

export type PropsDoEditorDoPadraoDeManejo = {
  readonly documento: DocumentoDoPadraoDeManejo;
  readonly conteudoInicial: PadraoDeManejoInformado;
  readonly acaoEmAndamento: AcaoEmAndamento;
  readonly conexao: ConexaoDoEditor;
  readonly aoSalvar: (padrao: PadraoDeManejoInformado) => void;
  readonly aoPublicar: (padrao: PadraoDeManejoInformado) => void;
};

export function conteudoParaEditar(documento: DocumentoDoPadraoDeManejo) {
  return documento.rascunho?.conteudo ?? documento.versoes.at(-1)?.conteudo;
}

function versaoBaseDo(documento: DocumentoDoPadraoDeManejo): VersaoPublicada<PadraoDeManejoInformado> | undefined {
  const baseadoNa = documento.rascunho?.baseadoNa;
  return documento.versoes.find((versao) => versao.numero === baseadoNa) ?? documento.versoes.at(-1);
}

export function BarraSemSinal({ proximaVersao }: { readonly proximaVersao: number }) {
  return (
    <div className="flex flex-col gap-3">
      <AvisoSemSinal>
        Padrões mudam o cálculo de todas as fazendas. Para não haver duas versões, editar e publicar só com internet.
      </AvisoSemSinal>
      <div className="flex justify-end gap-3">
        <Botao variante="secundario" disabled>
          Salvar rascunho
        </Botao>
        <Botao disabled>Publicar v{proximaVersao}</Botao>
      </div>
    </div>
  );
}

export function BloqueioDaPublicacao({ motivo }: { readonly motivo: string }) {
  return (
    <div role="alert" className="flex items-center gap-3 border-l-3 border-destructive bg-status-danger-soft px-6 py-4">
      <CircleX aria-hidden="true" className="size-4 shrink-0 text-destructive" />
      <p className="text-sm leading-5 text-foreground">{motivo}</p>
    </div>
  );
}

type PropsDaBarraDoEditor = {
  readonly props: PropsDoEditorDoPadraoDeManejo;
  readonly rascunho: PadraoDeManejoInformado;
  readonly base: VersaoPublicada<PadraoDeManejoInformado> | undefined;
  readonly proximaVersao: number;
  readonly bloqueada: 'sim' | 'nao';
};

function BarraDoEditor({ props, rascunho, base, proximaVersao, bloqueada }: PropsDaBarraDoEditor) {
  if (props.conexao === 'sem_sinal') return <BarraSemSinal proximaVersao={proximaVersao} />;
  const detalhe = base === undefined ? {} : { detalheDaBase: `publicada ${formatarDia(base.vigenteDesde)}` };
  const motivo = bloqueada === 'sim' ? { motivoParaNaoPublicar: 'Corrija os itens inválidos para publicar.' } : {};
  return (
    <BarraDoDocumento
      documento="Parâmetros de manejo"
      alteracoes={base === undefined ? 0 : mudancasDoPadrao(base.conteudo, rascunho).length}
      versaoBase={base?.numero ?? 0}
      {...detalhe}
      {...motivo}
      acaoEmAndamento={props.acaoEmAndamento}
      aoSalvar={() => {
        props.aoSalvar(rascunho);
      }}
      aoPublicar={() => {
        props.aoPublicar(rascunho);
      }}
    />
  );
}

function NotaDoEditor({ proximaVersao }: { readonly proximaVersao: number }) {
  return (
    <p className="text-xs leading-[18px] text-muted-foreground">
      • alterado no rascunho · contorno vermelho = inválido (não deixa publicar). Ao publicar a v{proximaVersao}: carga
      suporte e alertas das fazendas recalculados na hora; planos publicados mantêm a versão que usaram; consultores
      avisados (D-047). Fazenda com ajuste local (T-281) mantém o valor dela.
    </p>
  );
}

type PropsDasSecoes = {
  readonly rascunho: PadraoDeManejoInformado;
  readonly base: VersaoPublicada<PadraoDeManejoInformado> | undefined;
  readonly invalidos: InvalidosDoRascunho;
  readonly desabilitado: 'sim' | 'nao';
  readonly aoMudar: (rascunho: PadraoDeManejoInformado) => void;
};

function OfertaEFaixas({ rascunho, base, invalidos, desabilitado, aoMudar }: PropsDasSecoes) {
  const comuns = {
    parametros: rascunho.parametros,
    base: base?.conteudo.parametros,
    versaoBase: base?.numero,
    desabilitado,
    campoInvalido: invalidos.campoDoParametro,
    aoMudar: (parametros: PadraoDeManejoInformado['parametros']) => {
      aoMudar({ ...rascunho, parametros });
    },
  } as const;
  return (
    <div className="flex gap-6">
      <CartaoDaOferta {...comuns} />
      <CartaoDasFaixas {...comuns} faixasInvalidas={invalidos.faixas === 'invalidas' ? 'sim' : 'nao'} />
    </div>
  );
}

function LoteECurvas(props: PropsDasSecoes & { readonly documento: DocumentoDoPadraoDeManejo }) {
  const { rascunho, base, invalidos, desabilitado, aoMudar } = props;
  return (
    <>
      <div className="flex items-start gap-6">
        <TabelaDoTamanhoDeLote
          tamanhos={rascunho.tamanhoMaximoDeLote}
          base={base?.conteudo.tamanhoMaximoDeLote}
          classeInvalida={invalidos.classe}
          desabilitado={desabilitado}
          aoMudar={(tamanhoMaximoDeLote) => {
            aoMudar({ ...rascunho, tamanhoMaximoDeLote });
          }}
        />
        <PainelDeVersoes
          documento={{ ...props.documento, rascunho: { conteudo: rascunho, baseadoNa: base?.numero ?? null } }}
        />
      </div>
      <TabelaDasCurvas
        curvas={rascunho.curvasDeGanho}
        base={base?.conteudo.curvasDeGanho}
        invalidas={invalidos.curvas}
        mesDeInicioDasAguas={rascunho.parametros.mesDeInicioDasAguas}
        desabilitado={desabilitado}
        aoMudar={(curvasDeGanho) => {
          aoMudar({ ...rascunho, curvasDeGanho });
        }}
      />
    </>
  );
}

export function EditorDoPadraoDeManejo(props: PropsDoEditorDoPadraoDeManejo) {
  const base = versaoBaseDo(props.documento);
  const [rascunho, setRascunho] = useState(props.conteudoInicial);
  const proximaVersao = (props.documento.versoes.at(-1)?.numero ?? 0) + 1;
  const invalidos = invalidosDoRascunho(rascunho);
  const motivo = motivoDoBloqueio(invalidos, proximaVersao);
  const secoes: PropsDasSecoes = {
    rascunho,
    base,
    invalidos,
    desabilitado: props.conexao === 'sem_sinal' ? 'sim' : 'nao',
    aoMudar: setRascunho,
  };
  return (
    <div className="flex flex-col gap-6">
      <BarraDoEditor
        props={props}
        rascunho={rascunho}
        base={base}
        proximaVersao={proximaVersao}
        bloqueada={motivo === undefined ? 'nao' : 'sim'}
      />
      <OfertaEFaixas {...secoes} />
      <LoteECurvas {...secoes} documento={props.documento} />
      {motivo === undefined ? null : <BloqueioDaPublicacao motivo={motivo} />}
      <NotaDoEditor proximaVersao={proximaVersao} />
    </div>
  );
}
