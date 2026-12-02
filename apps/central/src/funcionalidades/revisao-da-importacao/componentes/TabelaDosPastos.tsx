import type { ForrageiraDoCatalogo, PastoNaRevisao } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import {
  detalheDoPasto,
  mensagemDaGravacao,
  nomeDoPastoNoAppAtual,
  revisadoPor,
  rotuloDaForrageira,
} from '../textos.ts';
import { CabecalhoDaColuna, CelulaDaLinha, NoAppAtual, TextoDaSituacao } from './PartesDaRevisao.tsx';
import { Seletor } from './Seletor.tsx';

export type EscolhaDaForrageiraNaTela = {
  readonly pastoId: string;
  readonly forrageiraId: string;
  readonly fracaoDaAreaEfetiva: number;
};

export type AoEscolherForrageira = (
  escolha: EscolhaDaForrageiraNaTela,
) => Promise<{ readonly ok: true } | { readonly ok: false; readonly codigo: string }>;

type Gravacao =
  { readonly tipo: 'parada' } | { readonly tipo: 'gravando' } | { readonly tipo: 'falhou'; readonly codigo: string };

function textoVazio(pasto: PastoNaRevisao, forrageiras: ReadonlyArray<ForrageiraDoCatalogo>) {
  const sugerida = forrageiras.find((forrageira) => forrageira.id === pasto.forrageiraSugeridaId);
  return sugerida === undefined ? 'Escolha a forrageira' : `Escolha a forrageira · sugestão: ${sugerida.nome}`;
}

function SituacaoDoPasto(props: { readonly pasto: PastoNaRevisao; readonly gravacao: Gravacao }) {
  const { pasto, gravacao } = props;
  if (pasto.situacao.tipo === 'revisado') {
    return <SeloDeStatus estado="ok" palavra={revisadoPor(pasto.situacao.revisorNome, pasto.situacao.revisadoNoDia)} />;
  }
  if (gravacao.tipo === 'gravando') return <TextoDaSituacao tom="neutro" texto="Gravando…" />;
  if (gravacao.tipo === 'falhou') return <TextoDaSituacao tom="erro" texto={mensagemDaGravacao(gravacao.codigo)} />;
  if (pasto.noAppAtual.fracaoDaAreaEfetiva === undefined) {
    return <TextoDaSituacao tom="falta" texto="Falta a AEE: ajuste no cadastro do pasto" />;
  }
  if (pasto.noAppAtual.capim?.includes('/') === true) {
    return <TextoDaSituacao tom="neutro" texto="Mistura: escolha a predominante" />;
  }
  return <TextoDaSituacao tom="neutro" texto="Falta a forrageira · fica fora do suporte até revisar" />;
}

function LinhaDoPasto(props: {
  readonly pasto: PastoNaRevisao;
  readonly forrageiras: ReadonlyArray<ForrageiraDoCatalogo>;
  readonly aoEscolherForrageira: AoEscolherForrageira;
}) {
  const { pasto } = props;
  const [gravacao, setGravacao] = useState<Gravacao>({ tipo: 'parada' });
  const { fracaoDaAreaEfetiva } = pasto.noAppAtual;
  const escolher = async (forrageiraId: string) => {
    if (fracaoDaAreaEfetiva === undefined || forrageiraId === '') return;
    setGravacao({ tipo: 'gravando' });
    const gravado = await props.aoEscolherForrageira({ pastoId: pasto.pastoId, forrageiraId, fracaoDaAreaEfetiva });
    setGravacao(gravado.ok ? { tipo: 'parada' } : { tipo: 'falhou', codigo: gravado.codigo });
  };
  const travado = pasto.situacao.tipo === 'revisado' || fracaoDaAreaEfetiva === undefined;
  return (
    <tr>
      <CelulaDaLinha>
        <NoAppAtual titulo={nomeDoPastoNoAppAtual(pasto.noAppAtual)} detalhe={detalheDoPasto(pasto.noAppAtual)} />
      </CelulaDaLinha>
      <CelulaDaLinha>
        <Seletor
          rotulo={`Forrageira na Central de ${pasto.noAppAtual.nome}`}
          valor={pasto.situacao.tipo === 'revisado' ? pasto.situacao.forrageiraId : ''}
          textoVazio={textoVazio(pasto, props.forrageiras)}
          opcoes={props.forrageiras.map((forrageira) => ({
            valor: forrageira.id,
            rotulo: rotuloDaForrageira(forrageira),
          }))}
          disponibilidade={travado ? 'travado' : gravacao.tipo === 'gravando' ? 'gravando' : 'livre'}
          aoEscolher={(valor) => void escolher(valor)}
        />
      </CelulaDaLinha>
      <CelulaDaLinha>
        <SituacaoDoPasto pasto={pasto} gravacao={gravacao} />
      </CelulaDaLinha>
    </tr>
  );
}

export function TabelaDosPastos(props: {
  readonly pastos: ReadonlyArray<PastoNaRevisao>;
  readonly forrageiras: ReadonlyArray<ForrageiraDoCatalogo>;
  readonly aoEscolherForrageira: AoEscolherForrageira;
}) {
  return (
    <table className="w-full table-fixed border-collapse">
      <thead>
        <tr>
          <CabecalhoDaColuna largura="w-[328px]">No app atual</CabecalhoDaColuna>
          <CabecalhoDaColuna largura="w-[372px]">Forrageira na Central</CabecalhoDaColuna>
          <CabecalhoDaColuna>Situação</CabecalhoDaColuna>
        </tr>
      </thead>
      <tbody>
        {props.pastos.map((pasto) => (
          <LinhaDoPasto
            key={pasto.pastoId}
            pasto={pasto}
            forrageiras={props.forrageiras}
            aoEscolherForrageira={props.aoEscolherForrageira}
          />
        ))}
      </tbody>
    </table>
  );
}
