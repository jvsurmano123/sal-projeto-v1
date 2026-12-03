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

export function DialogoDeNovoPreco(props: {
  readonly precos: readonly PrecoDoClienteDaTelaDeEstoque[];
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const [insumoId, setInsumoId] = useState(props.precos[0]?.id ?? '');
  const [preco, setPreco] = useState('');
  const [desde, setDesde] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const insumo = props.precos.find((candidato) => candidato.id === insumoId);
  const falta = oQueFalta(preco, desde);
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
          <Botao disabled={falta !== null} onClick={props.aoConfirmar}>
            {falta ?? 'Salvar preço'}
          </Botao>
        </>
      }
    >
      <Seletor
        rotulo="Insumo"
        valor={insumoId}
        aoMudar={setInsumoId}
        opcoes={props.precos.map((item) => ({ valor: item.id, rotulo: item.insumo }))}
      />
      <NumeroComUnidade
        rotulo="Preço"
        unidade={`R$ / ${insumo?.unidade ?? 't'}`}
        inputMode="decimal"
        value={preco}
        onChange={(evento) => {
          setPreco(evento.target.value);
        }}
      />
      <CampoDeTexto
        rotulo="Vale desde (dd/mm/aaaa)"
        value={desde}
        onChange={(evento) => {
          setDesde(evento.target.value);
        }}
      />
      <CampoDeTexto
        rotulo="Fornecedor"
        value={fornecedor}
        onChange={(evento) => {
          setFornecedor(evento.target.value);
        }}
      />
    </Dialogo>
  );
}
