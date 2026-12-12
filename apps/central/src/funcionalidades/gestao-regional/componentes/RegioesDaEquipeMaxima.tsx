import type { ComandoDaRegiao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { AvisoDoEnvio, Entrada, useEnvio } from '../../comum';
import type { PessoasDaEquipeMaximaDeExemplo, RegiaoDaEquipeMaxima } from '../tipos.ts';
import { AvisoNadaGravado, useNadaGravado } from './AvisoNadaGravado.tsx';

type Pedir = (id: string, comando: ComandoDaRegiao, resumo: string) => void;

function usePedidoDaRegiao(equipe: PessoasDaEquipeMaximaDeExemplo, aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const { situacao, enviar } = useEnvio(aoGravar);
  const aviso = useNadaGravado();
  const gerir = gestao.gerirRegiao;
  const pedir: Pedir = (id, comando, resumo) => {
    if (equipe.origem === 'exemplo') {
      aviso.registrar(resumo);
      return;
    }
    if (gerir !== undefined) enviar(gerir, { id, comando });
  };
  return {
    situacao,
    aviso,
    pedir,
    novoId: gestao.novoId,
    disponivel: equipe.origem === 'exemplo' || gerir !== undefined,
  };
}

function NomeDaRegiao(props: {
  readonly rotulo: string;
  readonly inicial: string;
  readonly acao: string;
  readonly aoSalvar: (nome: string) => void;
}) {
  const [nome, setNome] = useState(props.inicial);
  const [erro, setErro] = useState<string | undefined>(undefined);
  const salvar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const limpo = nome.trim();
    if (limpo === '') {
      setErro('Escreva o nome da região.');
      return;
    }
    setErro(undefined);
    if (limpo !== props.inicial) props.aoSalvar(limpo);
  };
  return (
    <form noValidate onSubmit={salvar} className="flex flex-wrap items-end gap-2">
      <div className="min-w-[200px] flex-1">
        <Entrada rotulo={props.rotulo} valor={nome} aoMudar={setNome} erro={erro} />
      </div>
      <Botao type="submit" variante="secundario">
        {props.acao}
      </Botao>
    </form>
  );
}

function ListaDeRegioes(props: { readonly regioes: ReadonlyArray<RegiaoDaEquipeMaxima>; readonly aoPedir: Pedir }) {
  if (props.regioes.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma região ainda. Crie a primeira abaixo.</p>;
  }
  return (
    <ul aria-label="Regiões" className="flex flex-col gap-3">
      {props.regioes.map(({ id, nome }) => (
        <li key={`${id}-${nome}`}>
          <NomeDaRegiao
            rotulo={`Nome da região ${nome}`}
            inicial={nome}
            acao="Renomear"
            aoSalvar={(novo) => {
              props.aoPedir(id, { tipo: 'renomear', nome: novo }, `Região renomeada para ${novo}`);
            }}
          />
        </li>
      ))}
    </ul>
  );
}

export function RegioesDaEquipeMaxima(props: {
  readonly equipe: PessoasDaEquipeMaximaDeExemplo;
  readonly aoGravar: () => void;
}) {
  const { equipe } = props;
  const { situacao, aviso, pedir, novoId, disponivel } = usePedidoDaRegiao(equipe, props.aoGravar);
  const [rodada, setRodada] = useState(0);
  if (equipe.alcance !== 'diretoria') return null;
  return (
    <section aria-label="Regiões da equipe" className="flex flex-col gap-3 border border-border bg-card p-4 md:p-5">
      <header>
        <h2 className="font-display text-titulo-2 font-semibold text-foreground">Regiões</h2>
        <p className="text-[13px] leading-5 text-muted-foreground">
          Só a diretoria cria e renomeia região. Cada mudança fica na auditoria.
        </p>
      </header>
      {disponivel ? (
        <>
          <ListaDeRegioes regioes={equipe.regioes} aoPedir={pedir} />
          <NomeDaRegiao
            key={rodada}
            rotulo="Nova região"
            inicial=""
            acao="Criar região"
            aoSalvar={(nome) => {
              pedir(novoId(), { tipo: 'criar', nome }, `Região ${nome} criada`);
              setRodada((atual) => atual + 1);
            }}
          />
        </>
      ) : (
        <p className="bg-secondary p-3 text-sm leading-5 text-muted-foreground">
          Criar e renomear região ainda não está disponível neste ambiente. Nada é simulado.
        </p>
      )}
      <AvisoNadaGravado acao={aviso.acao} />
      <AvisoDoEnvio situacao={situacao} />
    </section>
  );
}
