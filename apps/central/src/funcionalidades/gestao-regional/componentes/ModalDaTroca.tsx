import { Botao } from '@central/ui';
import { useState } from 'react';
import { Entrada, Escolha, Gaveta } from '../../comum';
import type { CargaDoConsultor, TrocaTemporaria } from '../tiposDosCustos.ts';
import { percentualDaCarga } from './BarraDeCarga.tsx';

export function ModalDaTroca(props: {
  readonly troca: TrocaTemporaria;
  readonly consultores: ReadonlyArray<CargaDoConsultor>;
  readonly aoConfirmar: (quemCobre: string) => void;
  readonly aoFechar: () => void;
}) {
  const { troca } = props;
  const [quemCobre, setQuemCobre] = useState(troca.sugestaoDeQuemCobre);
  const cobrindo = props.consultores.find(({ nome }) => nome === quemCobre);
  const antes = cobrindo === undefined ? 0 : percentualDaCarga(cobrindo.horas, cobrindo.capacidade);
  const depois =
    cobrindo === undefined ? 0 : percentualDaCarga(cobrindo.horas + troca.horasPorMes, cobrindo.capacidade);
  return (
    <Gaveta
      titulo={`Troca temporária · ${troca.ausente}`}
      forma="modal"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => {
              props.aoConfirmar(quemCobre);
            }}
          >
            Confirmar troca
          </Botao>
        </>
      }
    >
      <Escolha
        rotulo="Quem cobre"
        valor={quemCobre}
        opcoes={props.consultores.map(({ nome }) => ({ valor: nome, rotulo: nome }))}
        aoMudar={setQuemCobre}
      />
      <Entrada rotulo="Período" valor={`${troca.inicio} a ${troca.fim}`} aoMudar={() => undefined} readOnly />
      <p className="text-sm">
        {quemCobre} passa a <strong>publicar e entregar</strong> pelos {troca.clientes} clientes de {troca.ausente}{' '}
        nesse período. No fim ({troca.fim}) a carteira volta sozinha. A carga de {quemCobre} vai de {antes}% para{' '}
        <strong className={depois > 100 ? 'text-status-warning' : ''}>
          {depois}%{depois > 100 ? ' · Sobrecarga' : ''}
        </strong>
        .
      </p>
    </Gaveta>
  );
}
