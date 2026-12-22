import { useState } from 'react';
import { useFotoDoLancamento } from '../../../componentes/useFotoDoLancamento.ts';
import { diaCurto } from '../../../componentes/formatos.ts';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { RodapeDaRotina } from '../compartilhado/RodapeDaRotina.tsx';
import { SeletorNativo } from '../compartilhado/SeletorNativo.tsx';
import { opcoesDePasto } from '../compartilhado/opcoesDePasto.ts';
import { useLancar } from '../compartilhado/useLancar.ts';
import {
  AVALIACAO_VAZIA,
  epocaDoAno,
  oQueFaltaNaAvaliacao,
  payloadDaAvaliacao,
  type RascunhoDaAvaliacao,
} from './avaliacao.ts';
import { CamposDaEstrutura, CamposDoCapim, FotosDaAvaliacao } from './CamposDaAvaliacao.tsx';

export const prancheta = 'T-550' as const;

export function TelaAvaliacaoDePasto() {
  const { campo, retiroId, fazendaId, diaDoLancamento } = useFazendaNoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const foto = useFotoDoLancamento();
  const [avaliacao, setAvaliacao] = useState<RascunhoDaAvaliacao>(AVALIACAO_VAZIA);
  const pastos = campo.foto.pastos.filter((pasto) => retiroId === null || pasto.retiroId === retiroId);
  const nomeDoPasto = pastos.find(({ id }) => id === avaliacao.pastoId)?.nome;
  const mudar = (parte: Partial<RascunhoDaAvaliacao>) => {
    reiniciar();
    setAvaliacao((atual) => ({ ...atual, ...parte }));
  };

  return (
    <TelaDoCampo
      titulo={nomeDoPasto === undefined ? 'Avaliação de pasto' : `Avaliação · Pasto ${nomeDoPasto}`}
      subtitulo={`Época das ${epocaDoAno(diaDoLancamento)} · ${diaCurto(diaDoLancamento)} de ${diaDoLancamento.slice(0, 4)}`}
      voltarPara={`/campo/${fazendaId}/pasto`}
      rodape={
        <RodapeDaRotina
          tela="avaliacao"
          rotulo="Salvar avaliação"
          confirmacao="Avaliação salva"
          estado={estado}
          oQueFalta={oQueFaltaNaAvaliacao(avaliacao)}
          aoSalvar={() => {
            void enviar({ tipo: 'avaliacao_pasto', payload: payloadDaAvaliacao(avaliacao) }).then((id) => {
              if (id !== null) void foto.anexarAoEvento(id);
            });
          }}
        />
      }
    >
      <SeletorNativo
        rotulo="Pasto"
        vazio="Escolha o pasto"
        valor={avaliacao.pastoId}
        aoEscolher={(pastoId) => {
          mudar({ pastoId });
        }}
        opcoes={opcoesDePasto(campo.foto, retiroId)}
      />
      <CamposDoCapim avaliacao={avaliacao} mudar={mudar} />
      <CamposDaEstrutura avaliacao={avaliacao} mudar={mudar} />
      <FotosDaAvaliacao foto={foto.foto} aoTrocar={foto.escolher} />
      <AvisoDeErro estado={estado} />
    </TelaDoCampo>
  );
}
