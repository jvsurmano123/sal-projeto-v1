import type { ContratoLido } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, Entrada, Gaveta, lerDecimal, textoDoDia, useEnvio } from '../../comum';

export function ReajusteDoContrato(props: {
  readonly contrato: ContratoLido;
  readonly hoje: string;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
}) {
  const { gestao } = useCasosDeUso();
  const { contrato, hoje } = props;
  const { situacao, enviar } = useEnvio(props.aoGravar);
  const [vigenteDesde, setVigenteDesde] = useState(() => (hoje < contrato.inicio ? contrato.inicio : hoje));
  const [texto, setTexto] = useState(String(contrato.mensalidade ?? '').replace('.', ','));
  const mensalidade = lerDecimal(texto);
  const foraDaVigencia = vigenteDesde < contrato.inicio || vigenteDesde >= contrato.fim;
  return (
    <Gaveta
      titulo="Reajustar valor"
      aoFechar={props.aoFechar}
      rodape={
        <Botao
          disabled={mensalidade === null || foraDaVigencia}
          carregando={situacao.tipo === 'enviando'}
          onClick={() => {
            if (mensalidade === null || foraDaVigencia) return;
            enviar(gestao.enviarContrato, {
              id: contrato.id,
              comando: { tipo: 'reajustar', mensalidade, vigenteDesde },
            });
          }}
        >
          Registrar reajuste
        </Botao>
      }
    >
      <p className="text-sm">
        O valor novo vale a partir da data escolhida. O valor anterior fica no histórico. A vigência do contrato é de{' '}
        {textoDoDia(contrato.inicio)} a {textoDoDia(contrato.fim)}.
      </p>
      <Entrada rotulo="Nova mensalidade (R$)" inputMode="decimal" valor={texto} aoMudar={setTexto} />
      <Entrada
        rotulo="Vale a partir de"
        type="date"
        valor={vigenteDesde}
        aoMudar={setVigenteDesde}
        erro={foraDaVigencia ? 'Escolha um dia dentro da vigência do contrato.' : undefined}
      />
      <AvisoDoEnvio situacao={situacao} />
    </Gaveta>
  );
}
