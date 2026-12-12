import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { Entrada, lerDecimal, textoDoNumero } from '../../comum';
import type { ImplantacaoDaFazenda, InsumoDaImplantacao } from '../tipos.ts';

export type SaldoInicialDigitado = { readonly insumoId: string; readonly quilos: number };

function SaldoDoInsumo(props: {
  readonly insumo: InsumoDaImplantacao;
  readonly aberta: 'sim' | 'nao';
  readonly aoGravar: (saldo: SaldoInicialDigitado) => void;
}) {
  const [texto, setTexto] = useState('');
  const quilos = lerDecimal(texto);
  const { insumo } = props;
  if (insumo.saldoInicial !== null) {
    return (
      <li className="flex items-center gap-2 border-t border-border py-2 text-sm">
        <SeloDeStatus estado="ok" palavra="Contado" />
        {insumo.nome}: <span className="tabular-nums">{textoDoNumero(insumo.saldoInicial)}</span> kg
      </li>
    );
  }
  if (props.aberta === 'sim') {
    return (
      <li className="flex items-center gap-2 border-t border-border py-2 text-sm">
        <SeloDeStatus estado="estimated" palavra="Sem contagem" />
        {insumo.nome}: saldo inicial desconhecido
      </li>
    );
  }
  return (
    <li className="grid grid-cols-1 items-end gap-2 border-t border-border py-2 md:grid-cols-[1fr_auto]">
      <Entrada rotulo={`Saldo contado de ${insumo.nome} (kg)`} inputMode="decimal" valor={texto} aoMudar={setTexto} />
      <Botao
        variante="secundario"
        disabled={quilos === null || quilos < 0}
        onClick={() => {
          if (quilos !== null) props.aoGravar({ insumoId: insumo.id, quilos });
        }}
      >
        Gravar saldo inicial
      </Botao>
    </li>
  );
}

export function EtapaDoEstoque(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly aoGravar: (saldo: SaldoInicialDigitado) => void;
}) {
  const { insumos, abertura } = props.implantacao;
  const aberta = abertura === null ? 'nao' : 'sim';
  return (
    <div className="flex max-w-[560px] flex-col gap-2 text-sm">
      <p className="text-[13px] text-muted-foreground">
        {aberta === 'sim'
          ? 'A fazenda já abriu: daqui em diante o saldo é contado pelo dono ou pelo gerente, na tela de Saldos.'
          : 'Estoque inicial é opcional (D-313). Informe o que foi contado no depósito; um saldo por insumo. Sem contagem, a projeção mostra "saldo inicial desconhecido".'}
      </p>
      {insumos.length === 0 ? (
        <p className="flex items-center gap-2">
          <SeloDeStatus estado="estimated" palavra="Pulado" />
          Nenhum insumo cadastrado: saldo inicial desconhecido.
        </p>
      ) : (
        <ul aria-label="Saldo inicial por insumo">
          {insumos.map((insumo) => (
            <SaldoDoInsumo key={insumo.id} insumo={insumo} aberta={aberta} aoGravar={props.aoGravar} />
          ))}
        </ul>
      )}
    </div>
  );
}
