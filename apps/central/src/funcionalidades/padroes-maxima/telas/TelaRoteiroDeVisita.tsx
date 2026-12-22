import { sucesso } from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { CabecalhoDaPagina } from '../../casca';
import { ConteudoDaLeitura, useLeitura } from '../../comum';
import { AvisosDoRoteiro, EscolhaDaCopia } from '../componentes/AvisosDoRoteiro.tsx';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { EditorDoRoteiro } from '../componentes/EditorDoRoteiro.tsx';
import { TelaDoPadraoDocumental, type EditorDoPadrao } from '../componentes/TelaDoPadraoDocumental.tsx';
import {
  motivoParaNaoPublicarORoteiro,
  motivoParaNaoSalvarORoteiro,
  mudancasDoRoteiro,
} from '../dados/conferenciaDoRoteiro.ts';
import { gravacaoNaBarra } from '../dados/gravacaoNaBarra.ts';
import { roteiroParaEditar, roteiroParaGravar } from '../dados/roteiroEmEdicao.ts';
import { useRoteiroEmEdicao, type EdicaoDoRoteiro } from '../dados/useRoteiroEmEdicao.ts';

export const prancheta = 'T-609' as const;

const TITULO = 'Roteiro de visita';

type PropsDoRoteiro = EditorDoPadrao<'roteiro_visita'>;

function RoteiroAberto({ tela, gravacao, edicao }: PropsDoRoteiro & { readonly edicao: EdicaoDoRoteiro }) {
  const { roteiro } = edicao;
  const conteudo = roteiroParaGravar(roteiro);
  const publicado = tela.publicado === null ? null : roteiroParaGravar(roteiroParaEditar(tela.publicado));
  const publicar = motivoParaNaoPublicarORoteiro(roteiro);
  const salvar = motivoParaNaoSalvarORoteiro(roteiro);
  const veioDoServidor = edicao.origem === 'servidor' && edicao.saiu === null;
  return (
    <CorpoDoPadrao
      codigo="T-609"
      titulo={TITULO}
      documento={veioDoServidor ? tela.documento : { ...tela.documento, modoInicial: 'rascunho' }}
      alteracoes={mudancasDoRoteiro(conteudo, publicado).total}
      gravacao={gravacaoNaBarra(gravacao, conteudo, edicao.aoGuardarNoServidor)}
      {...(publicar === undefined ? {} : { motivoParaNaoPublicar: publicar })}
      {...(salvar === undefined ? {} : { motivoParaNaoSalvar: salvar })}
    >
      {(modo) => (
        <fieldset disabled={gravacao.acao !== 'nenhuma'} className="flex min-w-0 flex-col gap-4">
          {modo === 'rascunho' ? (
            <>
              <p className="text-[13px] leading-5 text-muted-foreground">
                Visitas já começadas continuam com o roteiro anterior.
              </p>
              <AvisosDoRoteiro edicao={edicao} />
            </>
          ) : null}
          <EditorDoRoteiro edicao={edicao} publicado={publicado} modo={modo} />
        </fieldset>
      )}
    </CorpoDoPadrao>
  );
}

function Roteiro(props: PropsDoRoteiro & { readonly autorId: string | null }) {
  const edicao = useRoteiroEmEdicao(props.tela.inicial, props.autorId);
  if (edicao.emDuvida === null) return <RoteiroAberto {...props} edicao={edicao} />;
  return (
    <>
      <CabecalhoDaPagina sobretitulo="Padrões Máxima › T-609" titulo={TITULO} />
      <EscolhaDaCopia edicao={edicao} />
    </>
  );
}

export function TelaRoteiroDeVisita() {
  const { gestao } = useCasosDeUso();
  const quemEdita = useLeitura(
    useCallback(
      () =>
        gestao.quemSou().then(
          (autorId) => sucesso(autorId),
          () => sucesso(null),
        ),
      [gestao],
    ),
  );
  return (
    <TelaDoPadraoDocumental tipo="roteiro_visita" rotulo="Abrindo o roteiro…">
      {(editor) => (
        <ConteudoDaLeitura leitura={quemEdita} rotulo="Abrindo o roteiro…">
          {(autorId) => <Roteiro {...editor} autorId={autorId} />}
        </ConteudoDaLeitura>
      )}
    </TelaDoPadraoDocumental>
  );
}
