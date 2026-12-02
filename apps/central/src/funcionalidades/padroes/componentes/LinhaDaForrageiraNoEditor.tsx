import { suporteDaForrageira } from '@central/aplicacao';
import type { ForrageiraInformada, ParametrosDeManejo } from '@central/dominio';
import { useState } from 'react';
import { CelulaNumerica, estadoDaCelula } from './CelulaNumerica.tsx';
import { formatarNumero } from './formatos.ts';
import {
  CAMPOS_NUMERICOS,
  comCampo,
  lerCampo,
  type CampoNumericoDaLinha,
  type LinhaInvalida,
} from './validacaoDasForrageiras.ts';

export const LARGURA_DA_COLUNA: Readonly<Record<'forrageira' | CampoNumericoDaLinha, string>> = {
  forrageira: 'w-[228px]',
  producaoPotencial: 'w-[120px]',
  diferimento: 'w-[112px]',
  densidadeEmKgMsPorCm: 'w-[104px]',
  diasDeSafra: 'w-[96px]',
  entradaEmCm: 'w-[88px]',
  saidaEmCm: 'w-[80px]',
};

export const ROTULO_DA_COLUNA: Readonly<Record<CampoNumericoDaLinha, string>> = {
  producaoPotencial: 'produção potencial',
  diferimento: 'diferimento',
  densidadeEmKgMsPorCm: 'densidade',
  diasDeSafra: 'dias de safra',
  entradaEmCm: 'altura de entrada',
  saidaEmCm: 'altura de saída',
};

export type PropsDaLinhaNoEditor = {
  readonly forrageira: ForrageiraInformada;
  readonly indice: number;
  readonly base: ForrageiraInformada | undefined;
  readonly invalida: LinhaInvalida | undefined;
  readonly manejo: ParametrosDeManejo;
  readonly desabilitado: 'sim' | 'nao';
  readonly aoMudar: (forrageira: ForrageiraInformada) => void;
};

const CAMPO_DE_TEXTO =
  'h-8 w-full rounded-none border border-input bg-card px-2 text-sm leading-5 text-foreground outline-none focus-visible:border-2 focus-visible:border-primary aria-invalid:border-2 aria-invalid:border-destructive';

function NomeDaForrageira({ forrageira, indice, base, invalida, desabilitado, aoMudar }: PropsDaLinhaNoEditor) {
  if (base !== undefined) {
    return (
      <span role="rowheader" className={`flex shrink-0 flex-col ${LARGURA_DA_COLUNA.forrageira}`}>
        <span className="text-sm leading-5 font-semibold text-foreground">{forrageira.nome}</span>
        <span className="text-xs leading-4 text-muted-foreground">{forrageira.sigla}</span>
      </span>
    );
  }
  const numero = String(indice + 1);
  const nomeInvalido = invalida?.campos.includes('nome') === true || undefined;
  return (
    <span role="rowheader" className={`flex shrink-0 gap-2 pr-3 ${LARGURA_DA_COLUNA.forrageira}`}>
      <input
        aria-label={`Nova forrageira ${numero} · nome`}
        aria-invalid={nomeInvalido}
        disabled={desabilitado === 'sim'}
        value={forrageira.nome}
        placeholder="Nome"
        onChange={(evento) => {
          aoMudar({ ...forrageira, nome: evento.target.value });
        }}
        className={`grow ${CAMPO_DE_TEXTO}`}
      />
      <input
        aria-label={`Nova forrageira ${numero} · sigla`}
        aria-invalid={nomeInvalido}
        disabled={desabilitado === 'sim'}
        value={forrageira.sigla}
        placeholder="Sigla"
        onChange={(evento) => {
          aoMudar({ ...forrageira, sigla: evento.target.value });
        }}
        className={`w-16 shrink-0 ${CAMPO_DE_TEXTO}`}
      />
    </span>
  );
}

function textoDoSuporte(props: PropsDaLinhaNoEditor, editando: 'sim' | 'nao') {
  if (editando === 'sim') return { texto: 'recalcula ao sair da célula', cor: 'text-muted-foreground' };
  if (props.invalida !== undefined) return { texto: props.invalida.mensagem, cor: 'text-destructive' };
  const suporte = suporteDaForrageira(props.forrageira.parametros, props.manejo);
  if (suporte === 'sem_suporte') return { texto: 'sem suporte', cor: 'text-muted-foreground' };
  return { texto: `${formatarNumero(suporte.nasAguas)} · ${formatarNumero(suporte.naSeca)}`, cor: 'text-foreground' };
}

function nomeParaRotulo({ forrageira, indice }: PropsDaLinhaNoEditor) {
  return forrageira.nome.trim() === '' ? `Nova forrageira ${String(indice + 1)}` : forrageira.nome;
}

export function LinhaDaForrageiraNoEditor(props: PropsDaLinhaNoEditor) {
  const [editando, setEditando] = useState<'sim' | 'nao'>('nao');
  const suporte = textoDoSuporte(props, editando);
  return (
    <div
      role="row"
      onFocus={() => {
        setEditando('sim');
      }}
      onBlur={() => {
        setEditando('nao');
      }}
      className="flex min-h-[52px] shrink-0 items-center border-t border-border px-4"
    >
      <NomeDaForrageira {...props} />
      {CAMPOS_NUMERICOS.map((campo) => {
        const valor = lerCampo(props.forrageira, campo);
        const base = props.base === undefined ? Number.NaN : lerCampo(props.base, campo);
        const invalida = props.invalida?.campos.includes(campo) === true ? 'sim' : 'nao';
        return (
          <span
            role="cell"
            key={campo}
            className={`flex shrink-0 items-center justify-end ${LARGURA_DA_COLUNA[campo]}`}
          >
            <CelulaNumerica
              rotulo={`${nomeParaRotulo(props)} · ${ROTULO_DA_COLUNA[campo]}`}
              valor={valor}
              casas={0}
              estado={estadoDaCelula(valor, base, invalida)}
              desabilitado={props.desabilitado}
              className={`${LARGURA_DA_COLUNA[campo]} px-2`}
              aoMudar={(novo) => {
                props.aoMudar(comCampo(props.forrageira, campo, novo));
              }}
            />
          </span>
        );
      })}
      <span role="cell" className={`grow basis-0 text-right text-sm leading-5 tabular-nums ${suporte.cor}`}>
        {suporte.texto}
      </span>
    </div>
  );
}
