import { Botao } from '@central/ui';
import { useState } from 'react';
import { Entrada, Escolha, Gaveta } from '../../comum';
import type { CargaDoConsultor } from '../tiposDosCustos.ts';
import { percentualSeHouverBase, textoDoPercentual } from './BarraDeCarga.tsx';
import { clientesDoAusente, nomeDoConsultor, type LinhaDistribuida, type PeriodoDaTroca } from './distribuicao.ts';

function trocaInicial(consultores: ReadonlyArray<CargaDoConsultor>, hoje: string): PeriodoDaTroca {
  return { ausente: consultores[0]?.id ?? '', quemCobre: consultores[1]?.id ?? '', inicio: hoje, fim: '' };
}

function Impacto(props: {
  readonly troca: PeriodoDaTroca;
  readonly consultores: ReadonlyArray<CargaDoConsultor>;
  readonly linhas: ReadonlyArray<LinhaDistribuida>;
}) {
  const { troca, consultores } = props;
  const clientes = clientesDoAusente(props.linhas, troca.ausente);
  const horas = clientes.reduce((soma, linha) => soma + linha.horasPorMes, 0);
  const cobrindo = consultores.find(({ id }) => id === troca.quemCobre);
  const antes = cobrindo === undefined ? null : percentualSeHouverBase(cobrindo.horas, cobrindo.capacidade);
  const depois = cobrindo === undefined ? null : percentualSeHouverBase(cobrindo.horas + horas, cobrindo.capacidade);
  const quem = nomeDoConsultor(consultores, troca.quemCobre);
  return (
    <p className="text-sm">
      {quem} passa a <strong>publicar e entregar</strong> pelos {clientes.length} clientes de{' '}
      {nomeDoConsultor(consultores, troca.ausente)} nesse período. No fim a carteira volta sozinha. A carga de {quem}{' '}
      vai de {textoDoPercentual(antes)} para{' '}
      <strong className={(depois ?? 0) > 100 ? 'text-status-warning' : ''}>
        {textoDoPercentual(depois)}
        {(depois ?? 0) > 100 ? ' · Sobrecarga' : ''}
      </strong>
      .
    </p>
  );
}

function podeConfirmar(troca: PeriodoDaTroca, linhas: ReadonlyArray<LinhaDistribuida>) {
  const completa = troca.ausente !== '' && troca.quemCobre !== '' && troca.inicio !== '' && troca.fim > troca.inicio;
  return completa && troca.ausente !== troca.quemCobre && clientesDoAusente(linhas, troca.ausente).length > 0;
}

export function ModalDaTroca(props: {
  readonly consultores: ReadonlyArray<CargaDoConsultor>;
  readonly linhas: ReadonlyArray<LinhaDistribuida>;
  readonly hoje: string;
  readonly aoConfirmar: (troca: PeriodoDaTroca) => void;
  readonly aoFechar: () => void;
}) {
  const [troca, setTroca] = useState(() => trocaInicial(props.consultores, props.hoje));
  const opcoes = props.consultores.map(({ id, nome }) => ({ valor: id, rotulo: nome }));
  const mudar = (campo: keyof PeriodoDaTroca) => (valor: string) => {
    setTroca((atual) => ({ ...atual, [campo]: valor }));
  };
  return (
    <Gaveta
      titulo="Troca temporária"
      forma="modal"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            disabled={!podeConfirmar(troca, props.linhas)}
            onClick={() => {
              props.aoConfirmar(troca);
            }}
          >
            Confirmar troca
          </Botao>
        </>
      }
    >
      <Escolha rotulo="Quem fica ausente" valor={troca.ausente} opcoes={opcoes} aoMudar={mudar('ausente')} />
      <Escolha rotulo="Quem cobre" valor={troca.quemCobre} opcoes={opcoes} aoMudar={mudar('quemCobre')} />
      <Entrada rotulo="Início" type="date" min={props.hoje} valor={troca.inicio} aoMudar={mudar('inicio')} />
      <Entrada rotulo="Fim (a carteira volta neste dia)" type="date" valor={troca.fim} aoMudar={mudar('fim')} />
      <Impacto troca={troca} consultores={props.consultores} linhas={props.linhas} />
    </Gaveta>
  );
}
