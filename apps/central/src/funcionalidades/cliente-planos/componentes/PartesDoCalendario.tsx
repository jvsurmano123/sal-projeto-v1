import type { CelulaDoCalendarioDaTelaDePlanos, DadosDoCalendarioSanitarioDaTelaDePlanos } from '@central/aplicacao';
import type { ModeloSanitarioPublicado } from '@central/dominio';
import { BarraDoDocumento, Botao, type AcaoEmAndamento } from '@central/ui';
import { celulaDosItens } from './calculosDoCalendario.ts';
import { DialogoDaCelula } from './DialogoDaCelula.tsx';
import { DialogoDeCopiarMes, DialogoDeModelo, DialogoDePublicar } from './DialogosDoCalendario.tsx';
import type { Alvo, Categorias, Dialogo, ResultadoDaAplicacaoDoModelo } from './edicaoDoCalendario.ts';
import { MESES } from './GradeSanitaria.tsx';

export function LegendaDaGrade({ aoCopiar }: { readonly aoCopiar: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
      <span>
        <strong className="text-foreground">▌Obrigatória</strong> · vem do Padrão Máxima ou da legislação e fica travada
        na grade
      </span>
      <span>• alterada no rascunho</span>
      <span className="grow" />
      <Botao variante="texto" onClick={aoCopiar}>
        Copiar mês →
      </Botao>
    </div>
  );
}

export function Dialogos(props: {
  readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos;
  readonly categorias: Categorias;
  readonly dialogo: Dialogo;
  readonly aoFechar: () => void;
  readonly aoSimular: () => void;
  readonly aoAplicarModelo: (modelo: ModeloSanitarioPublicado) => ResultadoDaAplicacaoDoModelo;
  readonly aoPublicar: () => void;
  readonly aoCopiar: (de: number, para: number) => void;
}) {
  const { conteudo } = props;
  if (props.dialogo === 'modelo') {
    return (
      <DialogoDeModelo
        modelos={conteudo.modelos}
        aoFechar={props.aoFechar}
        aoAplicar={(escolhido) => props.aoAplicarModelo({ ...escolhido, itens: [] })}
      />
    );
  }
  if (props.dialogo === 'copiar') {
    return (
      <DialogoDeCopiarMes
        aoFechar={props.aoFechar}
        aoConfirmar={(de, para) => {
          props.aoCopiar(de, para);
          props.aoFechar();
        }}
      />
    );
  }
  if (props.dialogo === 'publicar') {
    return (
      <DialogoDePublicar
        versao={conteudo.versaoPublicada + 1}
        vigenteDesde={conteudo.vigenteDesde}
        categorias={props.categorias}
        aoFechar={props.aoFechar}
        aoPublicar={() => {
          props.aoFechar();
          props.aoPublicar();
        }}
      />
    );
  }
  return null;
}

export function CelulaAberta(props: {
  readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos;
  readonly categorias: Categorias;
  readonly alvo: Alvo | undefined;
  readonly aoFechar: () => void;
  readonly aoAplicar: (alvo: Alvo, celula: CelulaDoCalendarioDaTelaDePlanos | null) => void;
}) {
  const { alvo } = props;
  if (alvo === undefined) return null;
  const categoria = props.categorias.find((atual) => atual.id === alvo.categoriaId);
  const celula = categoria?.celulas[alvo.mes];
  return (
    <DialogoDaCelula
      rotulo={`${categoria?.nome ?? ''} · ${MESES[alvo.mes] ?? ''}`}
      alvo={{ categoriaId: alvo.categoriaId, mes: alvo.mes + 1 }}
      itens={celula?.itens ?? []}
      produtos={props.conteudo.produtos}
      aoFechar={props.aoFechar}
      aoAplicar={(itens) => {
        props.aoAplicar(alvo, celulaDosItens(itens, props.conteudo.produtos));
        props.aoFechar();
      }}
    />
  );
}

export function BarraDoCalendario(props: {
  readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos;
  readonly alteracoes: number;
  readonly acao: AcaoEmAndamento;
  readonly modelo: 'sim' | 'nao';
  readonly aoModelo: () => void;
  readonly aoSalvar: () => void;
  readonly aoPublicar: () => void;
}) {
  const { conteudo } = props;
  return (
    <BarraDoDocumento
      documento={conteudo.titulo}
      alteracoes={props.alteracoes}
      versaoBase={conteudo.versaoPublicada}
      detalheDaBase={`modelo “${conteudo.modeloDeBase}” · substitui a ${conteudo.substitui}`}
      acaoEmAndamento={props.acao}
      acoes={
        props.modelo === 'sim' ? (
          <Botao variante="secundario" onClick={props.aoModelo}>
            Aplicar modelo…
          </Botao>
        ) : null
      }
      aoSalvar={props.aoSalvar}
      aoPublicar={props.aoPublicar}
    />
  );
}
