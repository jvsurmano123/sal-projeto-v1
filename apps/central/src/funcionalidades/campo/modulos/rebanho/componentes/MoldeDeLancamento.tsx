import { RodapeDoFormulario } from '@central/ui';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import type { LancamentoDoRebanho } from '../useLancarNoRebanho.ts';
import { AvisoDoRebanho } from './AvisoDoRebanho.tsx';
import { ResultadoSalvo } from './ResultadoSalvo.tsx';

export type PropsMoldeDeLancamento = {
  readonly titulo: string;
  readonly subtitulo?: string;
  readonly tipoDaVoz: string;
  readonly rotuloDoBotao: string;
  readonly oQueFalta?: string;
  readonly lancamento: LancamentoDoRebanho;
  readonly resumoDoSalvo: string;
  readonly aoSalvar: () => void;
  readonly aoLancarOutro: () => void;
  readonly children: ReactNode;
};

export function MoldeDeLancamento({
  titulo,
  subtitulo,
  tipoDaVoz,
  rotuloDoBotao,
  oQueFalta,
  lancamento,
  resumoDoSalvo,
  aoSalvar,
  aoLancarOutro,
  children,
}: PropsMoldeDeLancamento) {
  const navegar = useNavigate();
  const { fazendaId } = useFazendaNoCampo();
  const base = `/campo/${fazendaId}`;
  const cabecalho = {
    titulo,
    voltarPara: `${base}/rebanho`,
    ...(subtitulo === undefined ? {} : { subtitulo }),
  };
  if (lancamento.salvo !== null) {
    return (
      <TelaDoCampo {...cabecalho}>
        <ResultadoSalvo
          resumo={resumoDoSalvo}
          salvo={lancamento.salvo}
          aoLancarOutro={() => {
            lancamento.limpar();
            aoLancarOutro();
          }}
        />
      </TelaDoCampo>
    );
  }
  return (
    <TelaDoCampo
      {...cabecalho}
      rodape={
        <RodapeDoFormulario
          rotulo={rotuloDoBotao}
          aoSalvar={aoSalvar}
          aoFalar={() => {
            void navegar(`${base}/voz?tela=${tipoDaVoz}`);
          }}
          carregando={lancamento.carregando}
          {...(oQueFalta === undefined ? {} : { oQueFalta })}
        />
      }
    >
      {children}
      {lancamento.erro === null ? null : (
        <AvisoDoRebanho tom="perigo" alerta forma="caixa">
          {lancamento.erro}
        </AvisoDoRebanho>
      )}
    </TelaDoCampo>
  );
}
