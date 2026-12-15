import { autorizar } from '@central/dominio';
import { useState } from 'react';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { CampoDeData } from '../compartilhado/CampoDeData.tsx';
import { EscolhaEmBotoes } from '../compartilhado/EscolhaEmBotoes.tsx';
import { RodapeDaRotina } from '../compartilhado/RodapeDaRotina.tsx';
import { SeletorNativo } from '../compartilhado/SeletorNativo.tsx';
import { opcoesDePasto } from '../compartilhado/opcoesDePasto.ts';
import { useLancar } from '../compartilhado/useLancar.ts';
import { AvisosDaVedacao } from './AvisosDaVedacao.tsx';
import { TelaVedadoHoje } from './TelaVedadoHoje.tsx';

export const prancheta = 'T-552' as const;

type Motivo = 'vedacao' | 'reforma' | 'outro';

type Preenchimento = {
  readonly pastoId: string;
  readonly motivo: Motivo;
  readonly inicio: string;
  readonly fim: string;
  readonly motivoOutro: string;
};

const INICIAL: Preenchimento = { pastoId: '', motivo: 'vedacao', inicio: '', fim: '', motivoOutro: '' };

function textoDoQueFalta(preenchimento: Preenchimento): string | undefined {
  const { pastoId, motivo, inicio, fim, motivoOutro } = preenchimento;
  if (pastoId === '') return 'Escolha o pasto';
  if (inicio === '') return 'Informe o início';
  if (fim === '') return 'Informe o fim';
  return motivo === 'outro' && motivoOutro.trim() === '' ? 'Escreva o motivo' : undefined;
}

type PropsCampos = {
  readonly preenchimento: Preenchimento;
  readonly opcoes: ReturnType<typeof opcoesDePasto>;
  readonly aoMudar: (mudanca: Partial<Preenchimento>) => void;
};

function CamposDaVedacao({ preenchimento, opcoes, aoMudar }: PropsCampos) {
  return (
    <>
      <SeletorNativo
        rotulo="Pasto"
        vazio="Escolha o pasto"
        valor={preenchimento.pastoId}
        aoEscolher={(pastoId) => {
          aoMudar({ pastoId });
        }}
        opcoes={opcoes}
      />
      <EscolhaEmBotoes
        rotulo="Motivo"
        valor={preenchimento.motivo}
        aoEscolher={(motivo) => {
          aoMudar({ motivo });
        }}
        opcoes={[
          { valor: 'vedacao', rotulo: 'Descanso' },
          { valor: 'reforma', rotulo: 'Reforma' },
          { valor: 'outro', rotulo: 'Outro' },
        ]}
      />
      {preenchimento.motivo === 'outro' ? (
        <label className="flex flex-col gap-1.5">
          <span className="text-base leading-5 font-semibold">Qual motivo?</span>
          <input
            type="text"
            value={preenchimento.motivoOutro}
            placeholder="Ex.: cerca quebrada"
            onChange={({ target }) => {
              aoMudar({ motivoOutro: target.value });
            }}
            className="h-14 border-2 border-input bg-card px-3.5 text-base focus-visible:border-foreground focus-visible:outline-none"
          />
        </label>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <CampoDeData
          rotulo="Começa"
          valor={preenchimento.inicio}
          aoMudar={(inicio) => {
            aoMudar({ inicio });
          }}
        />
        <CampoDeData
          rotulo="Termina"
          valor={preenchimento.fim}
          aoMudar={(fim) => {
            aoMudar({ fim });
          }}
        />
      </div>
    </>
  );
}

export function TelaVedacao() {
  const { fazendaId, perfil } = useFazendaNoCampo();
  const podeRegistrar = autorizar(perfil.usuario, { tipo: 'registrar_vedacao' }, { id: fazendaId }).ok;
  return podeRegistrar ? <VedacaoDoConsultor /> : <TelaVedadoHoje />;
}

function VedacaoDoConsultor() {
  const { campo, retiroId, fazendaId } = useFazendaNoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const [preenchimento, setPreenchimento] = useState<Preenchimento>(INICIAL);
  const mudar = (mudanca: Partial<Preenchimento>) => {
    reiniciar();
    setPreenchimento((atual) => ({ ...atual, ...mudanca }));
  };
  return (
    <TelaDoCampo
      titulo="Vedação"
      subtitulo="Pasto fechado para descanso ou reforma"
      voltarPara={`/campo/${fazendaId}/pasto`}
      rodape={
        <RodapeDaRotina
          tela="vedacao"
          rotulo="Salvar vedação"
          confirmacao="Vedação salva"
          estado={estado}
          oQueFalta={textoDoQueFalta(preenchimento)}
          aoSalvar={() => {
            const { pastoId, inicio, fim, motivo, motivoOutro } = preenchimento;
            void enviar({
              tipo: 'vedacao',
              payload: { pastoId, inicio, fim, motivo, motivoOutro: motivo === 'outro' ? motivoOutro : null },
            });
          }}
        />
      }
    >
      <CamposDaVedacao preenchimento={preenchimento} opcoes={opcoesDePasto(campo.foto, retiroId)} aoMudar={mudar} />
      <AvisosDaVedacao jaMarcadas={campo.foto.vedacoes.filter((item) => item.pastoId === preenchimento.pastoId)} />
      <AvisoDeErro estado={estado} />
    </TelaDoCampo>
  );
}
