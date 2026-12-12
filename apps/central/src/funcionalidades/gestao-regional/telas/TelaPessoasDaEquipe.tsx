import { TabelaDensa } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, useLeitura } from '../../comum';
import { ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA } from '../componentes/acoesDaEquipeMaxima.ts';
import { AbasDaHome } from '../componentes/AbasDaHome.tsx';
import { colunasDasPessoasDaEquipe } from '../componentes/colunasDasPessoas.tsx';
import { ConvitesDaEquipeMaxima } from '../componentes/ConvitesDaEquipeMaxima.tsx';
import { GavetaDoMembro } from '../componentes/GavetaDoMembro.tsx';
import { RegioesDaEquipeMaxima } from '../componentes/RegioesDaEquipeMaxima.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import { topoDaLeitura } from '../componentes/topoDaLeitura.ts';
import type { PessoaDaEquipeMaxima, PessoasDaEquipeMaximaDeExemplo } from '../tipos.ts';

function ConteudoDasPessoas(props: { readonly equipe: PessoasDaEquipeMaximaDeExemplo; readonly aoGravar: () => void }) {
  const { equipe } = props;
  const [aberta, setAberta] = useState<PessoaDaEquipeMaxima | null>(null);
  const ativas = equipe.pessoas.filter(({ ativo }) => ativo).length;
  return (
    <>
      <TabelaDensa
        rotulo="Pessoas da equipe"
        colunas={colunasDasPessoasDaEquipe(equipe.eu, setAberta)}
        linhas={equipe.pessoas}
        chaveDaLinha={({ usuarioId }) => usuarioId}
        busca={{
          rotulo: 'Buscar pessoa',
          textoDaLinha: ({ nome, papel, regiao }) =>
            `${nome} ${ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[papel]} ${regiao ?? ''}`,
        }}
        contador={(visiveis) => `${String(visiveis.length)} pessoas · ${String(ativas)} ativas`}
        vazio="Nenhuma pessoa nesta busca."
      />
      <ConvitesDaEquipeMaxima equipe={equipe} />
      <RegioesDaEquipeMaxima equipe={equipe} aoGravar={props.aoGravar} />
      <p className="text-[13px] leading-5 text-muted-foreground">
        Clicar no nome abre as ações. A diretoria muda papel, região e acesso de qualquer pessoa; o gestor só dos
        consultores da própria região. Ninguém muda o próprio acesso.
      </p>
      {aberta === null ? null : (
        <GavetaDoMembro
          key={aberta.usuarioId}
          equipe={equipe}
          pessoa={aberta}
          aoFechar={() => {
            setAberta(null);
          }}
          aoGravar={() => {
            setAberta(null);
            props.aoGravar();
          }}
        />
      )}
    </>
  );
}

export function TelaPessoasDaEquipe() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.gestao.lerPessoasDaEquipeMaxima);
  const topo = topoDaLeitura(leitura.situacao);
  return (
    <MolduraDaPagina>
      <TopoDaTela sobretitulo={topo.sobretitulo} origem={topo.origem} titulo="Equipe Máxima" />
      <AbasDaHome />
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a equipe Máxima…">
        {(equipe) => <ConteudoDasPessoas equipe={equipe} aoGravar={leitura.atualizar} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
