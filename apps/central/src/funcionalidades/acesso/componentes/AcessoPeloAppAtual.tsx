import { Botao } from '@central/ui';
import { CabecalhoDeAcesso } from './MolduraDeAcesso';

export type SituacaoDaSaida = 'parada' | 'saindo';

const BOTAO_GRANDE =
  'flex h-14 w-full items-center justify-center text-[17px] leading-[22px] font-semibold md:h-12 md:text-[15px] md:leading-5 md:font-medium';

export function AcessoPeloAppAtual(props: {
  readonly enderecoDoAppAtual: string;
  readonly saida: SituacaoDaSaida;
  readonly aoSair: () => void;
}) {
  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <CabecalhoDeAcesso titulo="Seu acesso é pelo app atual">
        Sua conta não está na equipe Máxima. Na Central entram os consultores e a diretoria técnica; as fazendas e os
        funcionários continuam no app atual.
      </CabecalhoDeAcesso>
      <div className="flex flex-col gap-3">
        <a
          href={props.enderecoDoAppAtual}
          className={`${BOTAO_GRANDE} bg-primary text-primary-foreground transition-colors duration-150 hover:bg-primary-hover`}
        >
          Abrir o app atual
        </a>
        <Botao
          variante="secundario"
          carregando={props.saida === 'saindo'}
          textoCarregando="Saindo…"
          onClick={props.aoSair}
          className={BOTAO_GRANDE}
        >
          Sair
        </Botao>
      </div>
    </div>
  );
}
