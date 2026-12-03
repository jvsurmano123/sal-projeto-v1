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

export const prancheta = 'T-552' as const;

type Motivo = 'vedacao' | 'reforma';

type Preenchimento = { readonly pastoId: string; readonly inicio: string; readonly fim: string };

function textoDoQueFalta(
  registro: 'liberado' | 'bloqueado',
  { pastoId, inicio, fim }: Preenchimento,
): string | undefined {
  if (registro === 'bloqueado') return 'Só o consultor registra vedação';
  if (pastoId === '') return 'Escolha o pasto';
  if (inicio === '') return 'Informe o início';
  return fim === '' ? 'Informe o fim' : undefined;
}

export function TelaVedacao() {
  const { campo, retiroId, fazendaId, perfil } = useFazendaNoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const [pastoId, setPastoId] = useState('');
  const [motivo, setMotivo] = useState<Motivo>('vedacao');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const podeRegistrar = autorizar(perfil.usuario, { tipo: 'registrar_vedacao' }, { id: fazendaId }).ok;
  const mudando =
    <T,>(acao: (valor: T) => void) =>
    (valor: T) => {
      reiniciar();
      acao(valor);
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
          oQueFalta={textoDoQueFalta(podeRegistrar ? 'liberado' : 'bloqueado', { pastoId, inicio, fim })}
          aoSalvar={() => {
            void enviar({ tipo: 'vedacao', payload: { pastoId, inicio, fim, motivo } });
          }}
        />
      }
    >
      <SeletorNativo
        rotulo="Pasto"
        vazio="Escolha o pasto"
        valor={pastoId}
        aoEscolher={mudando(setPastoId)}
        opcoes={opcoesDePasto(campo.foto, retiroId)}
      />
      <EscolhaEmBotoes
        rotulo="Motivo"
        valor={motivo}
        aoEscolher={mudando(setMotivo)}
        opcoes={[
          { valor: 'vedacao', rotulo: 'Descanso' },
          { valor: 'reforma', rotulo: 'Reforma' },
        ]}
      />
      <div className="grid grid-cols-2 gap-2">
        <CampoDeData rotulo="Começa" valor={inicio} aoMudar={mudando(setInicio)} />
        <CampoDeData rotulo="Termina" valor={fim} aoMudar={mudando(setFim)} />
      </div>
      <AvisosDaVedacao
        podeRegistrar={podeRegistrar}
        jaMarcadas={campo.foto.vedacoes.filter((item) => item.pastoId === pastoId)}
      />
      <AvisoDeErro estado={estado} />
    </TelaDoCampo>
  );
}
