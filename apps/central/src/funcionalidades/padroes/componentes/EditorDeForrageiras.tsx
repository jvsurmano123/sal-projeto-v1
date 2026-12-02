import type { ForrageirasVigentes } from '@central/aplicacao';
import {
  codigoDaForrageira,
  type ForrageiraInformada,
  type TabelaDeForrageirasInformada,
  type VersaoPublicada,
} from '@central/dominio';
import { BarraDoDocumento, type AcaoEmAndamento } from '@central/ui';
import { useState } from 'react';
import { BarraSemSinal, BloqueioDaPublicacao, type ConexaoDoEditor } from './EditorDoPadraoDeManejo.tsx';
import { emPercentual, formatarDia, formatarNumero } from './formatos.ts';
import { LARGURA_DA_COLUNA, LinhaDaForrageiraNoEditor } from './LinhaDaForrageiraNoEditor.tsx';
import { contarAlteracoes, linhasInvalidas, motivoDoBloqueioDasForrageiras } from './validacaoDasForrageiras.ts';

export type PropsDoEditorDeForrageiras = {
  readonly forrageiras: ForrageirasVigentes;
  readonly acaoEmAndamento: AcaoEmAndamento;
  readonly conexao: ConexaoDoEditor;
  readonly aoSalvar: (tabela: TabelaDeForrageirasInformada) => void;
  readonly aoPublicar: (tabela: TabelaDeForrageirasInformada) => void;
};

type Base = VersaoPublicada<TabelaDeForrageirasInformada> | undefined;

const FORRAGEIRA_NOVA: ForrageiraInformada = {
  codigo: '',
  nome: '',
  sigla: '',
  parametros: {
    producaoPotencial: Number.NaN,
    diferimento: Number.NaN,
    densidadeEmKgMsPorCm: Number.NaN,
    diasDeSafra: Number.NaN,
    alturas: 'sem_altura',
  },
};

const TITULO = 'text-xs leading-4 text-muted-foreground';

const COLUNAS = [
  ['producaoPotencial', 'Produção potencial', 'kg MS/ha/ano'],
  ['diferimento', 'Diferimento', 'kg MS/ha'],
  ['densidadeEmKgMsPorCm', 'Densidade', 'kg MS/cm'],
  ['diasDeSafra', 'Safra', 'dias'],
  ['entradaEmCm', 'Entrada', 'cm'],
  ['saidaEmCm', 'Saída', 'cm'],
] as const;

function versaoBaseDas(forrageiras: ForrageirasVigentes): Base {
  const { versoes, rascunho } = forrageiras.documento;
  return versoes.find((versao) => versao.numero === rascunho?.baseadoNa) ?? versoes.at(-1);
}

function Cabecalho({ ofNasAguas }: { readonly ofNasAguas: string }) {
  return (
    <div role="row" className="flex items-end bg-secondary px-4 py-2.5">
      <span role="columnheader" className={`shrink-0 font-semibold ${TITULO} ${LARGURA_DA_COLUNA.forrageira}`}>
        Forrageira
      </span>
      {COLUNAS.map(([campo, titulo, unidade]) => (
        <span
          role="columnheader"
          key={campo}
          className={`flex shrink-0 flex-col items-end ${LARGURA_DA_COLUNA[campo]}`}
        >
          <span className={`font-semibold ${TITULO}`}>{titulo}</span>
          <span className={TITULO}>{unidade}</span>
        </span>
      ))}
      <span role="columnheader" className="flex grow basis-0 flex-col items-end">
        <span className={`font-semibold ${TITULO}`}>Suporte calculado · kg PV/ha</span>
        <span className={TITULO}>águas · seca (OF {ofNasAguas}%)</span>
      </span>
    </div>
  );
}

function codigoDaNova(nome: string, base: Base): string {
  const codigo = codigoDaForrageira(nome);
  const usado = base?.conteudo.forrageiras.some((forrageira) => forrageira.codigo === codigo) === true;
  return usado ? `${codigo}_nova` : codigo;
}

function comCodigo(forrageira: ForrageiraInformada, anterior: ForrageiraInformada | undefined, base: Base) {
  return anterior === undefined ? { ...forrageira, codigo: codigoDaNova(forrageira.nome, base) } : forrageira;
}

type PropsDaTabela = {
  readonly props: PropsDoEditorDeForrageiras;
  readonly rascunho: TabelaDeForrageirasInformada;
  readonly base: Base;
  readonly aoMudar: (rascunho: TabelaDeForrageirasInformada) => void;
};

function TabelaDoRascunho({ props, rascunho, base, aoMudar }: PropsDaTabela) {
  const invalidas = linhasInvalidas(rascunho);
  const desabilitado = props.conexao === 'sem_sinal' ? 'sim' : 'nao';
  const ofNasAguas = formatarNumero(emPercentual(props.forrageiras.manejo.ofertaDeForragemNasAguas));
  const mudarLinha = (indice: number, forrageira: ForrageiraInformada, anterior: ForrageiraInformada | undefined) => {
    const forrageiras = rascunho.forrageiras.map((atual, posicao) =>
      posicao === indice ? comCodigo(forrageira, anterior, base) : atual,
    );
    aoMudar({ forrageiras });
  };
  return (
    <div role="table" aria-label="Forrageiras do rascunho" className="flex flex-col border border-border bg-card">
      <Cabecalho ofNasAguas={ofNasAguas} />
      {rascunho.forrageiras.map((forrageira, indice) => {
        const anterior = base?.conteudo.forrageiras.find(({ codigo }) => codigo === forrageira.codigo);
        return (
          <LinhaDaForrageiraNoEditor
            key={indice}
            forrageira={forrageira}
            indice={indice}
            base={anterior}
            invalida={invalidas.get(indice)}
            manejo={props.forrageiras.manejo}
            desabilitado={desabilitado}
            aoMudar={(mudada) => {
              mudarLinha(indice, mudada, anterior);
            }}
          />
        );
      })}
      <div className="flex h-11 items-center border-t border-dashed border-border px-4">
        <button
          type="button"
          disabled={desabilitado === 'sim'}
          onClick={() => {
            aoMudar({ forrageiras: [...rascunho.forrageiras, FORRAGEIRA_NOVA] });
          }}
          className="min-h-11 text-sm leading-5 font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          + Nova forrageira
        </button>
      </div>
    </div>
  );
}

function NotaDoEditor({ proximaVersao, versaoBase }: { readonly proximaVersao: number; readonly versaoBase: number }) {
  return (
    <p className="text-[13px] leading-5 text-muted-foreground">
      • alterado no rascunho · contorno verde = editando · contorno vermelho = inválido (não deixa publicar). Valida ao
      sair da célula: diferimento menor que a produção, saída menor que a entrada, safra de 1 a 364 dias. Ao publicar a
      v{proximaVersao}: carga suporte das fazendas recalculada na hora; planos publicados mantêm a v{versaoBase};
      consultores avisados (D-047). Pasto com ajuste local (T-281) mantém o valor da fazenda.
    </p>
  );
}

type PropsDaBarra = {
  readonly props: PropsDoEditorDeForrageiras;
  readonly rascunho: TabelaDeForrageirasInformada;
  readonly base: Base;
  readonly proximaVersao: number;
  readonly bloqueada: 'sim' | 'nao';
};

function BarraDoEditor({ props, rascunho, base, proximaVersao, bloqueada }: PropsDaBarra) {
  if (props.conexao === 'sem_sinal') return <BarraSemSinal proximaVersao={proximaVersao} />;
  const detalhe = base === undefined ? {} : { detalheDaBase: `publicada ${formatarDia(base.vigenteDesde)}` };
  const motivo = bloqueada === 'sim' ? { motivoParaNaoPublicar: 'Corrija as células inválidas para publicar.' } : {};
  return (
    <BarraDoDocumento
      documento="Forrageiras"
      alteracoes={contarAlteracoes(rascunho, base?.conteudo)}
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

function rascunhoInicial(forrageiras: ForrageirasVigentes, base: Base): TabelaDeForrageirasInformada {
  return forrageiras.documento.rascunho?.conteudo ?? base?.conteudo ?? { forrageiras: [] };
}

export function EditorDeForrageiras(props: PropsDoEditorDeForrageiras) {
  const base = versaoBaseDas(props.forrageiras);
  const [rascunho, setRascunho] = useState(() => rascunhoInicial(props.forrageiras, base));
  const proximaVersao = (props.forrageiras.documento.versoes.at(-1)?.numero ?? 0) + 1;
  const motivo = motivoDoBloqueioDasForrageiras(rascunho, linhasInvalidas(rascunho), proximaVersao);
  const versaoBase = base?.numero ?? 0;
  return (
    <div className="flex flex-col gap-6">
      <BarraDoEditor
        props={props}
        rascunho={rascunho}
        base={base}
        proximaVersao={proximaVersao}
        bloqueada={motivo === undefined ? 'nao' : 'sim'}
      />
      <TabelaDoRascunho props={props} rascunho={rascunho} base={base} aoMudar={setRascunho} />
      {motivo === undefined ? null : <BloqueioDaPublicacao motivo={motivo} />}
      <NotaDoEditor proximaVersao={proximaVersao} versaoBase={versaoBase} />
    </div>
  );
}
