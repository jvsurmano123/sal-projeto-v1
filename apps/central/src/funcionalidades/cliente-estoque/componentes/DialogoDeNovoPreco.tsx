import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { lerNumero } from './formatacao.ts';

function oQueFalta(preco: string, desde: string) {
  const valor = lerNumero(preco);
  if (valor === null || valor <= 0) return 'Informe o preço';
  if (desde.trim() === '') return 'Informe desde quando vale';
  return null;
}

function dataIso(texto: string): string | null {
  const partes = texto.trim().split('/');
  if (partes.length !== 3) return null;
  const [dia, mes, ano] = partes;
  if (dia === undefined || mes === undefined || ano === undefined) return null;
  return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
}

function usePrecoNovo(props: {
  readonly precos: readonly PrecoDoClienteDaTelaDeEstoque[];
  readonly aoConfirmar: (novo: PrecoDoClienteDaTelaDeEstoque) => void;
}) {
  const [insumoId, setInsumoId] = useState(props.precos[0]?.id ?? '');
  const [preco, setPreco] = useState('');
  const [desde, setDesde] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const insumo = props.precos.find((candidato) => candidato.id === insumoId);
  const confirmar = () => {
    const valor = lerNumero(preco);
    const iso = dataIso(desde);
    if (valor === null || iso === null || insumo === undefined) return;
    const fornecedorFinal = fornecedor.trim() === '' ? 'Máxima' : fornecedor.trim();
    props.aoConfirmar({
      ...insumo,
      preco: valor,
      valeDesdeIso: iso,
      fornecedor: fornecedorFinal,
      historico: [{ valeDesde: desde.trim(), preco: valor, fornecedor: fornecedorFinal }, ...insumo.historico],
    });
  };
  return {
    insumoId,
    setInsumoId,
    preco,
    setPreco,
    desde,
    setDesde,
    fornecedor,
    setFornecedor,
    insumo,
    falta: oQueFalta(preco, desde),
    confirmar,
  };
}

export function DialogoDeNovoPreco(props: {
  readonly precos: readonly PrecoDoClienteDaTelaDeEstoque[];
  readonly aoFechar: () => void;
  readonly aoConfirmar: (novo: PrecoDoClienteDaTelaDeEstoque) => void;
}) {
  const novo = usePrecoNovo(props);
  return (
    <Dialogo
      forma="modal"
      sobretitulo="Tabela de preços do cliente"
      titulo="Novo preço"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao disabled={novo.falta !== null} onClick={novo.confirmar}>
            {novo.falta ?? 'Salvar preço'}
          </Botao>
        </>
      }
    >
      <Seletor
        rotulo="Insumo"
        valor={novo.insumoId}
        aoMudar={novo.setInsumoId}
        opcoes={props.precos.map((item) => ({ valor: item.id, rotulo: item.insumo }))}
      />
      <NumeroComUnidade
        rotulo="Preço"
        unidade={`R$ / ${novo.insumo?.unidade ?? 't'}`}
        inputMode="decimal"
        value={novo.preco}
        onChange={(evento) => {
          novo.setPreco(evento.target.value);
        }}
      />
      <CampoDeTexto
        rotulo="Vale desde (dd/mm/aaaa)"
        value={novo.desde}
        onChange={(evento) => {
          novo.setDesde(evento.target.value);
        }}
      />
      <CampoDeTexto
        rotulo="Fornecedor"
        value={novo.fornecedor}
        onChange={(evento) => {
          novo.setFornecedor(evento.target.value);
        }}
      />
    </Dialogo>
  );
}
