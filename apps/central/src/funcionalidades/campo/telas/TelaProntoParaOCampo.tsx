import { CabecalhoDeTela } from '@central/ui';
import { useNavigate } from 'react-router';
import { ApoioDaTela } from '../../casca/componentes/ApoioDaTela.tsx';
import { BlocoDaProntidao } from '../componentes/pronto/BlocoDaProntidao.tsx';
import { DadosDaFazenda, LancamentosGuardados, SecoesDoAparelho } from '../componentes/pronto/SecoesDoAparelho.tsx';
import { useFocoNoTitulo } from '../componentes/pronto/useFocoNoTitulo.ts';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useProntidaoDoCampo } from '../dados/useProntidaoDoCampo.ts';

export const prancheta = 'T-502' as const;

export function TelaProntoParaOCampo() {
  const { fazendaId } = useFazendaNoCampo();
  const conferido = useProntidaoDoCampo();
  const navegar = useNavigate();
  const { onFocus, onBlur } = useFocoNoTitulo();
  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <CabecalhoDeTela
        titulo="Pronto para o campo"
        subtitulo="Confira antes de sair"
        acao={<ApoioDaTela densidade="campo" />}
        aoVoltar={() => {
          void navegar(`/campo/${fazendaId}/menu`);
        }}
      />
      <main id="conteudo" className="flex grow flex-col" onFocus={onFocus} onBlur={onBlur}>
        <BlocoDaProntidao conferido={conferido} />
        <div className="flex flex-col bg-card">
          <DadosDaFazenda prontidao={conferido.prontidao} />
          <LancamentosGuardados prontidao={conferido.prontidao} />
          <SecoesDoAparelho {...conferido} />
        </div>
      </main>
    </div>
  );
}
