import type { EstoqueDoEscritorio } from '@central/aplicacao';
import type { InsumoDoCampo } from '@central/dominio';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Dialogo, Seletor, decimalPtBr } from '../../cliente/index.ts';
import type { AjusteDoEstoque } from '../dados/useEstoqueParaLancar.ts';
import { NOTA_DA_APROVACAO } from '../textosDoEstoque.ts';
import {
  diferencaDaContagem,
  embalagensDoInsumo,
  oQueFalta,
  pedidoDoDialogo,
  type ModoDoEstoque,
  type PedidoDoEstoque,
  type ValoresDoDialogo,
} from './calculosDoDialogo.ts';

export type { ModoDoEstoque, PedidoDoEstoque } from './calculosDoDialogo.ts';

const TEXTOS = {
  entrada: {
    titulo: 'Entrada de estoque',
    quantidade: 'Quantidade que entrou',
    nota: 'Observação (nota fiscal)',
    confirmar: 'Registrar entrada',
  },
  contagem: {
    titulo: 'Contagem de estoque',
    quantidade: 'Quilos contados',
    nota: '',
    confirmar: 'Salvar contagem',
  },
  ajuste: {
    titulo: 'Ajustar saldo',
    quantidade: 'Saldo contado',
    nota: 'Motivo do ajuste',
    confirmar: 'Ajustar saldo',
  },
} as const;

export type PropsDoDialogoDeEstoque = {
  readonly modo: ModoDoEstoque;
  readonly insumoInicial: string | undefined;
  readonly estoque: EstoqueDoEscritorio;
  readonly veReais: 'sim' | 'nao';
  readonly ajuste: AjusteDoEstoque;
  readonly gravando: boolean;
  readonly erro: string | null;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (pedido: PedidoDoEstoque) => void;
};

type Mudar = (campo: keyof ValoresDoDialogo, valor: string) => void;

function rotuloDaConfirmacao(props: PropsDoDialogoDeEstoque, diferenca: number | null) {
  if (props.modo !== 'entrada' && props.ajuste === 'com_aprovacao' && diferenca !== 0) return 'Enviar para aprovação';
  return TEXTOS[props.modo].confirmar;
}

function CamposDaEntrada(props: {
  readonly estoque: EstoqueDoEscritorio;
  readonly valores: ValoresDoDialogo;
  readonly veReais: 'sim' | 'nao';
  readonly mudar: Mudar;
}) {
  const { valores, mudar } = props;
  const embalagens = embalagensDoInsumo(props.estoque, valores.insumoId);
  const embalagem = embalagens.find(({ id }) => id === valores.embalagemId);
  return (
    <>
      {embalagens.length === 0 ? null : (
        <Seletor
          rotulo="Embalagem"
          valor={valores.embalagemId}
          aoMudar={(valor) => {
            mudar('embalagemId', valor);
          }}
          opcoes={[
            { valor: '', rotulo: 'Quilos (a granel)' },
            ...embalagens.map(({ id, nome }) => ({ valor: id, rotulo: nome })),
          ]}
        />
      )}
      <NumeroComUnidade
        rotulo={TEXTOS.entrada.quantidade}
        unidade={embalagem === undefined ? 'kg' : embalagem.nome}
        inputMode="decimal"
        value={valores.quantidade}
        onChange={(evento) => {
          mudar('quantidade', evento.target.value);
        }}
      />
      {props.veReais === 'sim' ? (
        <NumeroComUnidade
          rotulo="Preço por kg (opcional)"
          unidade="R$/kg"
          inputMode="decimal"
          value={valores.preco}
          onChange={(evento) => {
            mudar('preco', evento.target.value);
          }}
        />
      ) : null}
    </>
  );
}

function CamposDaContagem(props: {
  readonly modo: ModoDoEstoque;
  readonly insumo: InsumoDoCampo | undefined;
  readonly valores: ValoresDoDialogo;
  readonly ajuste: AjusteDoEstoque;
  readonly mudar: Mudar;
}) {
  const { insumo, valores, mudar } = props;
  const diferenca = insumo === undefined ? null : diferencaDaContagem(insumo, valores.quantidade);
  return (
    <>
      <p className="text-sm leading-5 text-muted-foreground">
        {insumo === undefined ? null : `Saldo no sistema: ${decimalPtBr(insumo.quilos, 0)} kg`}
        {diferenca === null ? null : ` · diferença: ${diferenca > 0 ? '+' : ''}${decimalPtBr(diferenca, 1)} kg`}
      </p>
      <NumeroComUnidade
        rotulo={TEXTOS[props.modo].quantidade}
        unidade="kg"
        inputMode="decimal"
        value={valores.quantidade}
        onChange={(evento) => {
          mudar('quantidade', evento.target.value);
        }}
      />
      {props.ajuste === 'com_aprovacao' && diferenca !== null && diferenca !== 0 ? (
        <p className="flex items-start gap-2 bg-status-warning-soft px-3 py-2 text-[13px] leading-[18px] text-foreground">
          <TriangleAlert aria-hidden="true" className="mt-px size-4 shrink-0 text-status-warning" />
          <span>{NOTA_DA_APROVACAO}</span>
        </p>
      ) : null}
    </>
  );
}

function Rodape(props: {
  readonly dialogo: PropsDoDialogoDeEstoque;
  readonly falta: string | null;
  readonly rotulo: string;
  readonly confirmar: () => void;
}) {
  const { dialogo, falta } = props;
  return (
    <>
      <Botao variante="secundario" onClick={dialogo.aoFechar}>
        Cancelar
      </Botao>
      <Botao
        disabled={falta !== null}
        carregando={dialogo.gravando}
        textoCarregando="Gravando…"
        onClick={props.confirmar}
      >
        {falta ?? props.rotulo}
      </Botao>
    </>
  );
}

function NotasDoDialogo({ erro }: { readonly erro: string | null }) {
  return (
    <>
      {erro === null ? null : (
        <p role="alert" className="text-[13px] leading-[18px] text-destructive">
          {erro}
        </p>
      )}
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Lançar no estoque precisa de internet: o escritório envia na hora, sem guardar para depois.
      </p>
    </>
  );
}

function valoresIniciais(props: PropsDoDialogoDeEstoque): ValoresDoDialogo {
  const inicial = props.estoque.insumos.find(({ id }) => id === props.insumoInicial) ?? props.estoque.insumos[0];
  return { insumoId: inicial?.id ?? '', embalagemId: '', quantidade: '', preco: '', nota: '' };
}

export function DialogoDeEstoque(props: PropsDoDialogoDeEstoque) {
  const textos = TEXTOS[props.modo];
  const [valores, setValores] = useState<ValoresDoDialogo>(() => valoresIniciais(props));
  const mudar: Mudar = (campo, valor) => {
    setValores((atuais) => ({ ...atuais, [campo]: valor, ...(campo === 'insumoId' ? { embalagemId: '' } : {}) }));
  };
  const insumo = props.estoque.insumos.find(({ id }) => id === valores.insumoId);
  const falta = oQueFalta(props.modo, valores, insumo);
  const diferenca = insumo === undefined ? null : diferencaDaContagem(insumo, valores.quantidade);
  const confirmar = () => {
    if (insumo !== undefined && falta === null) props.aoConfirmar(pedidoDoDialogo(props.modo, valores, insumo));
  };
  return (
    <Dialogo
      forma="modal"
      sobretitulo="Saldos de estoque"
      titulo={textos.titulo}
      aoFechar={props.aoFechar}
      rodape={
        <Rodape dialogo={props} falta={falta} rotulo={rotuloDaConfirmacao(props, diferenca)} confirmar={confirmar} />
      }
    >
      <Seletor
        rotulo="Insumo"
        valor={valores.insumoId}
        aoMudar={(valor) => {
          mudar('insumoId', valor);
        }}
        opcoes={props.estoque.insumos.map((item) => ({ valor: item.id, rotulo: item.nome }))}
      />
      {props.modo === 'entrada' ? (
        <CamposDaEntrada estoque={props.estoque} valores={valores} veReais={props.veReais} mudar={mudar} />
      ) : (
        <CamposDaContagem modo={props.modo} insumo={insumo} valores={valores} ajuste={props.ajuste} mudar={mudar} />
      )}
      {textos.nota === '' ? null : (
        <CampoDeTexto
          rotulo={textos.nota}
          value={valores.nota}
          onChange={(evento) => {
            mudar('nota', evento.target.value);
          }}
        />
      )}
      <NotasDoDialogo erro={props.erro} />
    </Dialogo>
  );
}
