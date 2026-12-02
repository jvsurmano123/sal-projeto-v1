import type { Epoca } from '@central/dominio';
import { useCallback, useState } from 'react';
import { AlternanciaDaEpoca } from '../componentes/AlternanciaDaEpoca.tsx';
import { AvisosDaLotacao } from '../componentes/AvisosDaLotacao.tsx';
import { BarraDaLotacao } from '../componentes/BarraDaLotacao.tsx';
import { IndicadoresDaFazenda } from '../componentes/IndicadoresDaFazenda.tsx';
import { LotesAcimaDoMaximo } from '../componentes/LotesAcimaDoMaximo.tsx';
import { RecomendacaoGeral } from '../componentes/RecomendacaoGeral.tsx';
import { ResumoDaFazenda } from '../componentes/ResumoDaFazenda.tsx';
import { ResumoDaPublicacao } from '../componentes/ResumoDaPublicacao.tsx';
import { TabelaDosPastos } from '../componentes/TabelaDosPastos.tsx';
import type { AcoesDaLotacao, LotacaoCarregada } from '../dados/useLotacaoDaFazenda.ts';
import { nomeDaEpoca } from '../exibicao.ts';
import { mensagemDaFalha } from '../textos.ts';
import { useEdicaoDaLotacao, type EdicaoDaLotacao } from './useEdicaoDaLotacao.ts';
import { useLarguraDaTela } from './useLarguraDaTela.ts';

export type AvisoDaAcao = { readonly tipo: 'sucesso' | 'falha'; readonly texto: string } | undefined;

type Publicacao = {
  readonly aberta: 'sim' | 'nao';
  readonly publicando: 'sim' | 'nao';
  readonly erro: string | undefined;
};

const FECHADA: Publicacao = { aberta: 'nao', publicando: 'nao', erro: undefined };

function usePublicacao(edicao: EdicaoDaLotacao, acoes: AcoesDaLotacao, avisar: (aviso: AvisoDaAcao) => void) {
  const [publicacao, setPublicacao] = useState<Publicacao>(FECHADA);
  const salvar = async () => {
    edicao.setAcao('salvando');
    const resultado = await acoes.salvar(edicao.epoca, edicao.recomendacao);
    edicao.setAcao('nenhuma');
    avisar(
      resultado.ok
        ? { tipo: 'sucesso', texto: 'Rascunho salvo.' }
        : { tipo: 'falha', texto: mensagemDaFalha(resultado.codigo) },
    );
  };
  const abrir = async () => {
    edicao.setAcao('publicando');
    const salvo = await acoes.salvar(edicao.epoca, edicao.recomendacao);
    edicao.setAcao('nenhuma');
    if (!salvo.ok) {
      avisar({ tipo: 'falha', texto: mensagemDaFalha(salvo.codigo) });
      return;
    }
    avisar(undefined);
    setPublicacao({ aberta: 'sim', publicando: 'nao', erro: undefined });
  };
  const confirmar = async () => {
    setPublicacao({ aberta: 'sim', publicando: 'sim', erro: undefined });
    const resultado = await acoes.publicar();
    if (!resultado.ok) {
      setPublicacao({ aberta: 'sim', publicando: 'nao', erro: mensagemDaFalha(resultado.codigo) });
      return;
    }
    setPublicacao(FECHADA);
    avisar({ tipo: 'sucesso', texto: 'Lotação publicada. A versão fica só leitura.' });
  };
  const cancelar = useCallback(() => {
    setPublicacao(FECHADA);
  }, []);
  return { publicacao, salvar, abrir, confirmar, cancelar };
}

function TituloDaLotacao({ epoca, aoMudar }: { readonly epoca: Epoca; readonly aoMudar: (epoca: Epoca) => void }) {
  return (
    <div className="flex flex-col gap-3 pt-2 md:flex-row md:items-end md:justify-between md:gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Pastagem · lotação × suporte por época
        </p>
        <h2 id="titulo-da-lotacao" className="font-display text-titulo-1 font-semibold text-foreground">
          Carga suporte
        </h2>
      </div>
      <AlternanciaDaEpoca epoca={epoca} aoMudar={aoMudar} />
    </div>
  );
}

export function EditorDaLotacao({
  carregada,
  acoes,
  avisar,
}: {
  readonly carregada: LotacaoCarregada;
  readonly acoes: AcoesDaLotacao;
  readonly avisar: (aviso: AvisoDaAcao) => void;
}) {
  const edicao = useEdicaoDaLotacao(carregada);
  const { publicacao, salvar, abrir, confirmar, cancelar } = usePublicacao(edicao, acoes, avisar);
  const { lotacao, epoca, modo, barra } = edicao;
  const largura = useLarguraDaTela();
  return (
    <div className="flex flex-col gap-4">
      <TituloDaLotacao epoca={epoca} aoMudar={edicao.mudarEpoca} />
      <BarraDaLotacao
        documento={`Lotação · ${nomeDaEpoca(epoca)}`}
        estado={barra}
        aoSalvar={() => void salvar()}
        aoPublicar={() => void abrir()}
        aoEditar={edicao.editar}
      />
      <ResumoDaFazenda epocas={carregada.epocas} epoca={epoca} />
      <IndicadoresDaFazenda indicadores={lotacao.indicadores} parametros={lotacao.parametros} />
      <AvisosDaLotacao lotacao={lotacao} />
      <TabelaDosPastos
        lotacao={lotacao}
        modo={modo}
        textos={edicao.textos}
        aoEscrever={edicao.escreverNoPasto}
        largura={largura}
      />
      <div className="flex flex-col gap-4 md:flex-row md:items-stretch">
        <RecomendacaoGeral epoca={epoca} modo={modo} texto={edicao.geral} aoEscrever={edicao.escreverGeral} />
        <LotesAcimaDoMaximo lotes={lotacao.cadastro.lotesAcimaDoMaximo} lotesAtivos={lotacao.cadastro.lotesAtivos} />
      </div>
      {publicacao.aberta === 'sim' && barra.tipo === 'rascunho' ? (
        <ResumoDaPublicacao
          lotacao={lotacao}
          recomendacao={edicao.recomendacao}
          versao={barra.proximaVersao}
          publicando={publicacao.publicando}
          erro={publicacao.erro}
          aoConfirmar={() => void confirmar()}
          aoCancelar={cancelar}
        />
      ) : null}
    </div>
  );
}
