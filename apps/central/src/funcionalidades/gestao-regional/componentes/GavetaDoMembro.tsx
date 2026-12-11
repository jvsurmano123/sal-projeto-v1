import type { ComandoDaEquipeMaxima, PapelNaEquipeMaxima } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { AvisoDoEnvio, Escolha, Gaveta, useEnvio, type SituacaoDoEnvio } from '../../comum';
import type { PessoaDaEquipeMaxima, PessoasDaEquipeMaximaDeExemplo, RegiaoDaEquipeMaxima } from '../tipos.ts';
import {
  acoesDoMembroDaEquipeMaxima,
  PAPEIS_DA_EQUIPE_MAXIMA,
  papelDaEquipeMaximaPedeRegiao,
  regioesDeDestinoNaEquipeMaxima,
  ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA,
} from './acoesDaEquipeMaxima.ts';
import { AvisoNadaGravado, useNadaGravado } from './AvisoNadaGravado.tsx';
import { ModalDeDesativarMembro } from './ModalDeDesativarMembro.tsx';

type Pedir = (comando: ComandoDaEquipeMaxima, resumo: string) => void;

function opcoesDasRegioes(regioes: ReadonlyArray<RegiaoDaEquipeMaxima>) {
  return regioes.map(({ id, nome }) => ({ valor: id, rotulo: nome }));
}

function papelEscolhido(valor: string, atual: PapelNaEquipeMaxima): PapelNaEquipeMaxima {
  return PAPEIS_DA_EQUIPE_MAXIMA.find((papel) => papel === valor) ?? atual;
}

function TrocarPapel(props: {
  readonly pessoa: PessoaDaEquipeMaxima;
  readonly regioes: ReadonlyArray<RegiaoDaEquipeMaxima>;
  readonly aoPedir: Pedir;
}) {
  const { pessoa } = props;
  const [papel, setPapel] = useState<PapelNaEquipeMaxima>(pessoa.papel);
  const [regiaoId, setRegiaoId] = useState(pessoa.regiaoId ?? props.regioes[0]?.id ?? '');
  const pedeRegiao = papelDaEquipeMaximaPedeRegiao(papel);
  const destino = pedeRegiao ? regiaoId : null;
  const mudou = papel !== pessoa.papel || destino !== pessoa.regiaoId;
  return (
    <fieldset className="flex flex-col gap-3 border border-border p-4">
      <legend className="px-1 text-sm font-semibold">Papel na equipe</legend>
      <Escolha
        rotulo="Novo papel"
        valor={papel}
        opcoes={PAPEIS_DA_EQUIPE_MAXIMA.map((valor) => ({ valor, rotulo: ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[valor] }))}
        aoMudar={(valor) => {
          setPapel(papelEscolhido(valor, papel));
        }}
      />
      {pedeRegiao ? (
        <Escolha
          rotulo="Região do papel"
          valor={regiaoId}
          opcoes={opcoesDasRegioes(props.regioes)}
          aoMudar={setRegiaoId}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Diretoria e suporte ficam sem região.</p>
      )}
      <Botao
        variante="secundario"
        disabled={!mudou || (pedeRegiao && regiaoId === '')}
        onClick={() => {
          props.aoPedir(
            { tipo: 'trocar_papel', papel, regiaoId: destino },
            `Papel de ${pessoa.nome} trocado para ${ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[papel]}`,
          );
        }}
      >
        Trocar papel
      </Botao>
    </fieldset>
  );
}

function TrocarRegiao(props: {
  readonly pessoa: PessoaDaEquipeMaxima;
  readonly regioes: ReadonlyArray<RegiaoDaEquipeMaxima>;
  readonly aoPedir: Pedir;
}) {
  const [regiaoId, setRegiaoId] = useState(props.regioes[0]?.id ?? '');
  return (
    <fieldset className="flex flex-col gap-3 border border-border p-4">
      <legend className="px-1 text-sm font-semibold">Região</legend>
      <Escolha rotulo="Nova região" valor={regiaoId} opcoes={opcoesDasRegioes(props.regioes)} aoMudar={setRegiaoId} />
      <Botao
        variante="secundario"
        disabled={regiaoId === ''}
        onClick={() => {
          props.aoPedir({ tipo: 'trocar_regiao', regiaoId }, `Região de ${props.pessoa.nome} trocada`);
        }}
      >
        Trocar região
      </Botao>
    </fieldset>
  );
}

function ResumoDoMembro({ pessoa }: { readonly pessoa: PessoaDaEquipeMaxima }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <span>{ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[pessoa.papel]}</span>
      <span className="text-muted-foreground">· {pessoa.regiao ?? 'sem região'}</span>
      <span className="text-muted-foreground">
        · {pessoa.clientes === 1 ? '1 cliente' : `${String(pessoa.clientes)} clientes`}
      </span>
      <SeloDeStatus estado={pessoa.ativo ? 'ok' : 'offline'} palavra={pessoa.ativo ? 'Ativo' : 'Desativada'} />
    </div>
  );
}

function usePedidoDoMembro(equipe: PessoasDaEquipeMaximaDeExemplo, pessoa: PessoaDaEquipeMaxima, aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const { situacao, enviar } = useEnvio(aoGravar);
  const aviso = useNadaGravado();
  const gerir = gestao.gerirEquipeMaxima;
  const pedir = (comando: ComandoDaEquipeMaxima, resumo: string) => {
    if (equipe.origem === 'exemplo') {
      aviso.registrar(resumo);
      return;
    }
    if (gerir !== undefined) enviar(gerir, { id: pessoa.usuarioId, comando });
  };
  return { situacao, aviso, pedir, disponivel: equipe.origem === 'exemplo' || gerir !== undefined };
}

type AcoesDoMembro = ReturnType<typeof acoesDoMembroDaEquipeMaxima>;

function semAcao(acoes: AcoesDoMembro) {
  return !acoes.trocarPapel && !acoes.trocarRegiao && !acoes.desativar && !acoes.reativar;
}

function RodapeDoMembro(props: {
  readonly acoes: AcoesDoMembro;
  readonly situacao: SituacaoDoEnvio;
  readonly aoDesativar: () => void;
  readonly aoReativar: () => void;
}) {
  return (
    <>
      {props.acoes.desativar ? (
        <Botao variante="secundario" onClick={props.aoDesativar}>
          Desativar
        </Botao>
      ) : null}
      {props.acoes.reativar ? (
        <Botao carregando={props.situacao.tipo === 'enviando'} onClick={props.aoReativar}>
          Reativar
        </Botao>
      ) : null}
    </>
  );
}

function AvisoDoAlcance(props: {
  readonly acoes: AcoesDoMembro;
  readonly disponibilidade: 'disponivel' | 'indisponivel';
}) {
  if (semAcao(props.acoes)) {
    return (
      <p className="bg-secondary p-3 text-sm leading-5 text-muted-foreground">
        Você só vê esta pessoa. Só a diretoria muda papel e acesso fora dos consultores da sua região, e ninguém muda o
        próprio acesso.
      </p>
    );
  }
  if (props.disponibilidade === 'disponivel') return null;
  return (
    <p className="bg-secondary p-3 text-sm leading-5 text-muted-foreground">
      Mudar a equipe ainda não está disponível neste ambiente. Nada é simulado.
    </p>
  );
}

function TrocasDoMembro(props: {
  readonly equipe: PessoasDaEquipeMaximaDeExemplo;
  readonly pessoa: PessoaDaEquipeMaxima;
  readonly acoes: AcoesDoMembro;
  readonly aoPedir: Pedir;
}) {
  const { equipe, pessoa, acoes } = props;
  return (
    <>
      {acoes.trocarPapel ? <TrocarPapel pessoa={pessoa} regioes={equipe.regioes} aoPedir={props.aoPedir} /> : null}
      {acoes.trocarRegiao ? (
        <TrocarRegiao
          pessoa={pessoa}
          regioes={regioesDeDestinoNaEquipeMaxima(equipe, pessoa)}
          aoPedir={props.aoPedir}
        />
      ) : null}
      {pessoa.ativo ? null : (
        <p className="text-sm leading-5 text-muted-foreground">
          Reativar devolve o acesso sem clientes. A carteira é redistribuída em "Distribuir carteira".
        </p>
      )}
    </>
  );
}

export function GavetaDoMembro(props: {
  readonly equipe: PessoasDaEquipeMaximaDeExemplo;
  readonly pessoa: PessoaDaEquipeMaxima;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
}) {
  const { equipe, pessoa } = props;
  const [confirmando, setConfirmando] = useState<'nao' | 'sim'>('nao');
  const { situacao, aviso, pedir, disponivel } = usePedidoDoMembro(equipe, pessoa, props.aoGravar);
  const acoes = acoesDoMembroDaEquipeMaxima(equipe, pessoa);
  const liberadas = disponivel ? acoes : acoesDoMembroDaEquipeMaxima({ ...equipe, alcance: 'leitura' }, pessoa);
  return (
    <>
      <Gaveta
        titulo={pessoa.nome}
        aoFechar={props.aoFechar}
        rodape={
          semAcao(liberadas) ? undefined : (
            <RodapeDoMembro
              acoes={liberadas}
              situacao={situacao}
              aoDesativar={() => {
                setConfirmando('sim');
              }}
              aoReativar={() => {
                pedir({ tipo: 'reativar' }, `${pessoa.nome} reativada`);
              }}
            />
          )
        }
      >
        <ResumoDoMembro pessoa={pessoa} />
        <AvisoDoAlcance acoes={acoes} disponibilidade={disponivel ? 'disponivel' : 'indisponivel'} />
        <TrocasDoMembro equipe={equipe} pessoa={pessoa} acoes={liberadas} aoPedir={pedir} />
        <AvisoNadaGravado acao={aviso.acao} />
        {confirmando === 'sim' ? null : <AvisoDoEnvio situacao={situacao} />}
      </Gaveta>
      {confirmando === 'sim' ? (
        <ModalDeDesativarMembro
          pessoa={pessoa}
          situacao={situacao}
          aoFechar={() => {
            setConfirmando('nao');
          }}
          aoConfirmar={() => {
            if (equipe.origem === 'exemplo') setConfirmando('nao');
            pedir({ tipo: 'desativar' }, `${pessoa.nome} desativada`);
          }}
        />
      ) : null}
    </>
  );
}
