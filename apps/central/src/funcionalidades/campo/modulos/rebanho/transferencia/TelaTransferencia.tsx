import { cabecasDoLote } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { PassoAtual } from './PassoAtual.tsx';
import { PassosDaTransferencia } from './PassosDaTransferencia.tsx';
import { RodapeDaTransferencia } from './RodapeDaTransferencia.tsx';
import { useTransferencia } from './useTransferencia.ts';

export const prancheta = 'T-543' as const;

export function TelaTransferencia() {
  const { campo, online, diaDoLancamento } = useFazendaNoCampo();
  const controle = useTransferencia();
  const { estado, origem, lancamento } = controle;
  const emResultado = estado.passo === 'resultado';
  const rodape = emResultado ? undefined : (
    <RodapeDaTransferencia
      passo={estado.passo}
      oQueFalta={controle.oQueFalta}
      carregando={lancamento.carregando}
      aoVoltar={controle.voltar}
      aoAvancar={controle.avancar}
    />
  );
  return (
    <TelaDoCampo
      titulo="Transferência"
      voltarPara={controle.base}
      {...(origem === undefined ? {} : { subtitulo: `${origem.nome} · ${numero(cabecasDoLote(origem))} cab` })}
      {...(rodape === undefined ? {} : { rodape })}
    >
      {emResultado ? null : <PassosDaTransferencia passo={estado.passo} />}
      <PassoAtual
        foto={campo.foto}
        lotes={controle.lotes}
        origem={origem}
        dia={diaDoLancamento}
        estado={estado}
        aoMudar={controle.setEstado}
        precisaDeAprovacao={controle.precisaDeAprovacao}
        online={online}
        resultado={{
          salvo: lancamento.salvo,
          erro: lancamento.erro,
          aoCorrigir: controle.corrigir,
          aoNova: controle.nova,
          aoConcluir: controle.concluir,
        }}
      />
    </TelaDoCampo>
  );
}
