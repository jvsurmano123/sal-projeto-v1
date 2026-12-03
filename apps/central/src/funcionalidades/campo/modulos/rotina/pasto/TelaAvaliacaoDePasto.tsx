import { Camera } from 'lucide-react';
import { useState } from 'react';
import { diaCurto } from '../../../componentes/formatos.ts';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { RodapeDaRotina } from '../compartilhado/RodapeDaRotina.tsx';
import { SeletorNativo } from '../compartilhado/SeletorNativo.tsx';
import { useLancar } from '../compartilhado/useLancar.ts';
import { AVALIACAO_VAZIA, payloadDaAvaliacao, type RascunhoDaAvaliacao } from './avaliacao.ts';
import { CamposDaEstrutura, CamposDoCapim } from './CamposDaAvaliacao.tsx';

export const prancheta = 'T-550' as const;

export function TelaAvaliacaoDePasto() {
  const { campo, retiroId, fazendaId, diaDoLancamento } = useFazendaNoCampo();
  const { estado, enviar, reiniciar } = useLancar();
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
      subtitulo={`Dia ${diaCurto(diaDoLancamento)}`}
      voltarPara={`/campo/${fazendaId}/pasto`}
      rodape={
        <RodapeDaRotina
          tela="avaliacao"
          rotulo="Salvar avaliação"
          confirmacao="Avaliação salva"
          estado={estado}
          oQueFalta={avaliacao.pastoId === '' ? 'Escolha o pasto' : undefined}
          aoSalvar={() => {
            void enviar({ tipo: 'avaliacao_pasto', payload: payloadDaAvaliacao(avaliacao) });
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
        opcoes={pastos.map(({ id, nome }) => ({ valor: id, rotulo: nome }))}
      />
      <CamposDoCapim avaliacao={avaliacao} mudar={mudar} />
      <CamposDaEstrutura avaliacao={avaliacao} mudar={mudar} />
      <p className="flex items-start gap-2 border-2 border-dashed border-input bg-secondary p-3 text-base leading-6">
        <Camera aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
        Fotos com localização ainda não estão disponíveis nesta versão.
      </p>
      <AvisoDeErro estado={estado} />
    </TelaDoCampo>
  );
}
