import type { DadosDaEstruturaDaTelaDeCadastro, RetiroDaTelaDeCadastro } from '@central/aplicacao';
import { useState } from 'react';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { FaixaDeNumeros, FiltroPorChips, Numero } from '../../cliente/index.ts';
import { TabelaDePastos, TabelaDeRetiros } from './TabelasDaEstrutura.tsx';

const TODOS = 'todos';

function soma(retiros: readonly RetiroDaTelaDeCadastro[], campo: 'currais' | 'cochos' | 'pluviometros') {
  return String(retiros.reduce((total, retiro) => total + retiro[campo], 0));
}

export function CorpoDaEstrutura(props: {
  readonly fazendaId: string;
  readonly conteudo: DadosDaEstruturaDaTelaDeCadastro;
  readonly aoExcluir: (retiro: RetiroDaTelaDeCadastro) => void;
}) {
  const { conteudo } = props;
  const [filtro, setFiltro] = useState<string>(TODOS);
  const pastos = filtro === TODOS ? conteudo.pastos : conteudo.pastos.filter((pasto) => pasto.retiroId === filtro);
  return (
    <>
      <FaixaDeNumeros>
        <Numero rotulo="Retiros" valor={String(conteudo.retiros.length)} />
        <Numero rotulo="Currais" valor={soma(conteudo.retiros, 'currais')} />
        <Numero rotulo="Cochos" valor={soma(conteudo.retiros, 'cochos')} />
        <Numero rotulo="Pluviômetros" valor={soma(conteudo.retiros, 'pluviometros')} />
        <Numero
          rotulo="Sistemas de terminação"
          valor={String(conteudo.sistemasDeTerminacao)}
          detalhe={
            <Link className="text-primary hover:underline" to={enderecoDaFazenda(props.fazendaId, 'plano-tatico')}>
              Gerenciar no Plano Tático
            </Link>
          }
        />
      </FaixaDeNumeros>
      <TabelaDeRetiros retiros={conteudo.retiros} aoExcluir={props.aoExcluir} />
      <FiltroPorChips
        rotulo="Pastos por retiro"
        valor={filtro}
        aoMudar={setFiltro}
        opcoes={[
          { valor: TODOS, rotulo: 'Todos os retiros' },
          ...conteudo.retiros.map((retiro) => ({ valor: retiro.id, rotulo: retiro.nome })),
        ]}
      />
      <TabelaDePastos pastos={pastos} retiros={conteudo.retiros} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Esta lista mostra os pastos já detalhados no cadastro. Área com ≈ é estimada, não medida.
      </p>
    </>
  );
}
