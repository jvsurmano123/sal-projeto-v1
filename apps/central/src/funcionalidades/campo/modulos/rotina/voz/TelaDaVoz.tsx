import { useNavigate, useSearchParams } from 'react-router';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { EtapaDeInicio, EtapaGravando, EtapaGuardada } from './EtapasDaVoz.tsx';
import { RascunhoDaVozNaTela } from './RascunhoDaVozNaTela.tsx';
import { telaDaVoz } from './telas.ts';
import { useGravacao } from './useGravacao.ts';

export const prancheta = 'T-590' as const;

export function TelaDaVoz() {
  const { fazendaId, online } = useFazendaNoCampo();
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const tela = telaDaVoz(params.get('tela'));
  const { fase, segundos, comecar, parar } = useGravacao(params.get('tela') ?? '', online ? 'online' : 'offline');
  const abrirFormulario = () => {
    void navegar(`/campo/${fazendaId}/${tela.caminho}`);
  };

  return (
    <TelaDoCampo titulo="Lançar falando" subtitulo={tela.rotulo}>
      {fase.tipo === 'inicio' ? <EtapaDeInicio aoComecar={comecar} /> : null}
      {fase.tipo === 'gravando' ? <EtapaGravando segundos={segundos} online={online} aoParar={parar} /> : null}
      {fase.tipo === 'guardado' ? (
        <EtapaGuardada segundos={fase.segundos} online={online} aoPreencherAMao={abrirFormulario} />
      ) : null}
      {fase.tipo === 'rascunho' ? (
        <RascunhoDaVozNaTela rascunho={fase.rascunho} aoCorrigir={abrirFormulario} aoConfirmar={abrirFormulario} />
      ) : null}
    </TelaDoCampo>
  );
}
