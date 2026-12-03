import type { InsumoDoSaldoDaTelaDeEstoque } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { lerNumero } from './formatacao.ts';

export type ModoDoEstoque = 'entrada' | 'ajuste';

const TEXTOS = {
  entrada: {
    titulo: 'Entrada de estoque',
    quantidade: 'Quantidade que entrou',
    nota: 'Observação (nota fiscal)',
    confirmar: 'Registrar entrada',
    falta: 'Informe a quantidade',
  },
  ajuste: {
    titulo: 'Ajustar saldo',
    quantidade: 'Saldo contado',
    nota: 'Motivo do ajuste',
    confirmar: 'Ajustar saldo',
    falta: 'Informe o saldo contado',
  },
} as const;

function quantidadeValida(modo: ModoDoEstoque, texto: string) {
  const valor = lerNumero(texto);
  if (valor === null) return false;
  return modo === 'entrada' ? valor > 0 : valor >= 0;
}

function oQueFalta(modo: ModoDoEstoque, quantidade: string, nota: string) {
  if (!quantidadeValida(modo, quantidade)) return TEXTOS[modo].falta;
  if (modo === 'ajuste' && nota.trim() === '') return 'Escreva o motivo';
  return null;
}

export function DialogoDeEstoque(props: {
  readonly modo: ModoDoEstoque;
  readonly insumoInicial?: string | undefined;
  readonly insumos: readonly InsumoDoSaldoDaTelaDeEstoque[];
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const textos = TEXTOS[props.modo];
  const [insumoId, setInsumoId] = useState(props.insumoInicial ?? props.insumos[0]?.id ?? '');
  const [quantidade, setQuantidade] = useState('');
  const [nota, setNota] = useState('');
  const insumo = props.insumos.find((candidato) => candidato.id === insumoId);
  const falta = oQueFalta(props.modo, quantidade, nota);
  return (
    <Dialogo
      forma="modal"
      sobretitulo="Saldos de estoque"
      titulo={textos.titulo}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao disabled={falta !== null} onClick={props.aoConfirmar}>
            {falta ?? textos.confirmar}
          </Botao>
        </>
      }
    >
      <Seletor
        rotulo="Insumo"
        valor={insumoId}
        aoMudar={setInsumoId}
        opcoes={props.insumos.map((item) => ({ valor: item.id, rotulo: item.nome }))}
      />
      <NumeroComUnidade
        rotulo={textos.quantidade}
        unidade={insumo?.unidade ?? 'kg'}
        inputMode="decimal"
        value={quantidade}
        onChange={(evento) => {
          setQuantidade(evento.target.value);
        }}
      />
      <CampoDeTexto
        rotulo={textos.nota}
        value={nota}
        onChange={(evento) => {
          setNota(evento.target.value);
        }}
      />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Lançar no estoque precisa de internet: o aparelho não guarda esta ação para depois.
      </p>
    </Dialogo>
  );
}
