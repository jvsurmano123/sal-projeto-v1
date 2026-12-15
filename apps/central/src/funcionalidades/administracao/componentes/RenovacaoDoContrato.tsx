import type { ContratoLido } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, Entrada, Gaveta, lerDecimal, somarDias, textoDoDia, useEnvio } from '../../comum';
import { useVisaoDoValor } from '../valorSoDaDiretoria.ts';

const DIAS_DO_ANO = 365;

export function RenovacaoDoContrato(props: {
  readonly contrato: ContratoLido;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
}) {
  const { gestao } = useCasosDeUso();
  const { contrato } = props;
  const { situacao, enviar } = useEnvio(props.aoGravar);
  const [fim, setFim] = useState(() => somarDias(contrato.fim, DIAS_DO_ANO));
  const [texto, setTexto] = useState(String(contrato.mensalidade ?? '').replace('.', ','));
  const mensalidade = lerDecimal(texto);
  const comValor = useVisaoDoValor() === 'com_valor';
  const faltaValor = comValor && mensalidade === null;
  return (
    <Gaveta
      titulo="Renovar contrato"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao
            variante="secundario"
            onClick={() => {
              enviar(gestao.enviarContrato, { id: contrato.id, comando: { tipo: 'encerrar' } });
            }}
          >
            Encerrar contrato
          </Botao>
          <Botao
            disabled={faltaValor}
            carregando={situacao.tipo === 'enviando'}
            onClick={() => {
              if (faltaValor) return;
              const valor = comValor && mensalidade !== null ? { mensalidade } : {};
              enviar(gestao.enviarContrato, { id: contrato.id, comando: { tipo: 'renovar', fim, ...valor } });
            }}
          >
            Registrar renovação
          </Botao>
        </>
      }
    >
      <p className="text-sm">A nova vigência começa em {textoDoDia(contrato.fim)}.</p>
      <Entrada rotulo="Novo fim" type="date" valor={fim} aoMudar={setFim} />
      {comValor ? (
        <Entrada rotulo="Nova mensalidade (R$)" inputMode="decimal" valor={texto} aoMudar={setTexto} />
      ) : null}
      <AvisoDoEnvio situacao={situacao} />
    </Gaveta>
  );
}
