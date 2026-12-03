import type { NomeNaFazenda } from '@central/aplicacao';
import type { PessoaDaFazenda } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { CabecalhoDaPagina, MolduraDaPagina, useFazendaDaSessao } from '../../casca';
import { ConteudoDaLeitura, Entrada } from '../../comum';
import { GavetaDaPessoa } from '../componentes/GavetaDaPessoa.tsx';
import { useEquipe } from '../dados/leituras.ts';
import { ROTULO_DA_PERMISSAO, ROTULO_DO_PERFIL } from '../textos.ts';

export const prancheta = 'T-406' as const;

type Retiro = { readonly id: string; readonly nome: string };
type Linha = { readonly pessoa: PessoaDaFazenda; readonly nome: string };

const PAPEIS_DE_FORA: Readonly<Record<string, string>> = {
  dono_cliente: 'Dono',
  consultor_responsavel: 'Consultor responsável',
  consultor_secundario: 'Consultor secundário',
};

function textoDosRetiros(pessoa: PessoaDaFazenda, retiros: ReadonlyArray<Retiro>) {
  const nomes = retiros.filter(({ id }) => pessoa.retiros.includes(id)).map(({ nome }) => nome);
  return nomes.length === 0 ? 'Todos os retiros' : nomes.join(', ');
}

function textoDasExcecoes({ excecoes }: PessoaDaFazenda) {
  return excecoes
    .map(({ permissao, estado }) => `${estado === 'liga' ? '+' : '−'} ${ROTULO_DA_PERMISSAO[permissao]}`)
    .join(' · ');
}

function LinhaDaPessoa(
  props: Linha & {
    readonly retiros: ReadonlyArray<Retiro>;
    readonly eu: string | null;
    readonly aoAbrir: () => void;
  },
) {
  const { pessoa } = props;
  return (
    <li className="flex flex-col gap-3 border-t border-border px-4 py-3 md:grid md:grid-cols-[2fr_1fr_2fr_auto_auto] md:items-center">
      <span className="font-semibold">
        {props.nome}
        {pessoa.usuarioId === props.eu ? <span className="font-normal text-muted-foreground"> (você)</span> : null}
      </span>
      <span className="text-sm">{ROTULO_DO_PERFIL[pessoa.perfil]}</span>
      <span className="text-sm text-muted-foreground">
        {textoDosRetiros(pessoa, props.retiros)}
        {pessoa.excecoes.length === 0 ? null : <span className="block">{textoDasExcecoes(pessoa)}</span>}
      </span>
      <SeloDeStatus estado={pessoa.ativo ? 'ok' : 'offline'} palavra={pessoa.ativo ? 'Ativo' : 'Desativado'} />
      {pessoa.usuarioId === props.eu ? (
        <span className="w-24" />
      ) : (
        <Botao variante="secundario" aria-label={`Editar ${props.nome}`} onClick={props.aoAbrir}>
          Editar
        </Botao>
      )}
    </li>
  );
}

function PessoasDeFora({ nomes }: { readonly nomes: ReadonlyArray<NomeNaFazenda> }) {
  return nomes
    .filter(({ papel }) => papel in PAPEIS_DE_FORA)
    .map(({ usuarioId, nome, papel }) => (
      <li key={usuarioId} className="flex flex-wrap items-center gap-x-4 border-t border-border px-4 py-3">
        <span className="font-semibold">{nome}</span>
        <span className="text-sm text-muted-foreground">{PAPEIS_DE_FORA[papel]} · não é editável aqui</span>
      </li>
    ));
}

export function TelaEquipeDaFazenda() {
  const { fazendaId, nome } = useFazendaDaSessao();
  const leitura = useEquipe(fazendaId);
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState<Linha | null>(null);
  const fechar = () => {
    setAberta(null);
  };
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo={`${nome} · administração`} titulo="Equipe e permissões">
        Quem entra na fazenda, com qual papel, em quais retiros e com quais exceções.
      </CabecalhoDaPagina>
      <Entrada rotulo="Buscar por nome" type="search" valor={busca} aoMudar={setBusca} />
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando a equipe">
        {({ equipe, nomes, retiros, eu }) => {
          const linhas = equipe
            .map((pessoa) => ({
              pessoa,
              nome: nomes.find(({ usuarioId }) => usuarioId === pessoa.usuarioId)?.nome ?? 'Pessoa sem nome',
            }))
            .filter((linha) => linha.nome.toLowerCase().includes(busca.trim().toLowerCase()));
          return (
            <>
              <ul className="border border-t-0 border-border bg-card">
                {linhas.map((linha) => (
                  <LinhaDaPessoa
                    key={linha.pessoa.id}
                    {...linha}
                    retiros={retiros}
                    eu={eu}
                    aoAbrir={() => {
                      setAberta(linha);
                    }}
                  />
                ))}
                <PessoasDeFora nomes={nomes} />
              </ul>
              <p className="text-sm text-muted-foreground">
                O convite por celular ainda não está ligado: peça ao consultor para cadastrar a pessoa.
              </p>
              {aberta === null ? null : (
                <GavetaDaPessoa
                  {...aberta}
                  retiros={retiros}
                  aoFechar={fechar}
                  aoGravar={() => {
                    fechar();
                    leitura.atualizar();
                  }}
                />
              )}
            </>
          );
        }}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
