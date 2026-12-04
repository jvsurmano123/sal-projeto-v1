import { useNavigate, useSearchParams } from 'react-router';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { EtapaDeInicio, EtapaGravando, EtapaGuardada, RodapeDaGravacao } from './EtapasDaVoz.tsx';
import { RascunhoDaVozNaTela, RodapeDoRascunho } from './RascunhoDaVozNaTela.tsx';
import { cronometro, telaDaVoz } from './telas.ts';
import { useGravacao, type FaseDaVoz } from './useGravacao.ts';

export const prancheta = 'T-590' as const;

type PropsDoRodape = {
  readonly fase: FaseDaVoz;
  readonly aoParar: () => void;
  readonly aoCorrigir: () => void;
};

function RodapeDaVoz({ fase, aoParar, aoCorrigir }: PropsDoRodape) {
  if (fase.tipo === 'gravando') return <RodapeDaGravacao aoParar={aoParar} />;
  if (fase.tipo !== 'rascunho') return null;
  const temTranscricao = fase.rascunho.transcricao.trim() !== '';
  return (
    <RodapeDoRascunho
      exemplo={fase.rascunho.exemplo}
      temTranscricao={temTranscricao}
      aoCorrigir={aoCorrigir}
      aoConfirmar={aoCorrigir}
    />
  );
}

export function TelaDaVoz() {
  const { fazendaId, online, campo } = useFazendaNoCampo();
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const tela = telaDaVoz(params.get('tela'));
  const { fase, segundos, comecar, parar } = useGravacao(params.get('tela') ?? '', online ? 'online' : 'offline');
  const abrirFormulario = () => {
    void navegar(`/campo/${fazendaId}/${tela.caminho}`);
  };
  const rascunho = fase.tipo === 'rascunho' ? fase.rascunho : null;

  return (
    <TelaDoCampo
      titulo={rascunho === null ? 'Lançar falando' : `Lançar ${tela.rotulo.toLowerCase()}`}
      subtitulo={rascunho === null ? 'Fale como falaria com o gerente' : `Rascunho do áudio de ${cronometro(segundos)}`}
      rodape={<RodapeDaVoz fase={fase} aoParar={parar} aoCorrigir={abrirFormulario} />}
    >
      {fase.tipo === 'inicio' ? <EtapaDeInicio aoComecar={comecar} /> : null}
      {fase.tipo === 'gravando' ? <EtapaGravando segundos={segundos} online={online} aoParar={parar} /> : null}
      {fase.tipo === 'guardado' ? (
        <EtapaGuardada segundos={fase.segundos} online={online} aoPreencherAMao={abrirFormulario} />
      ) : null}
      {rascunho === null ? null : <RascunhoDaVozNaTela rascunho={rascunho} segundos={segundos} hoje={campo.hoje} />}
    </TelaDoCampo>
  );
}
