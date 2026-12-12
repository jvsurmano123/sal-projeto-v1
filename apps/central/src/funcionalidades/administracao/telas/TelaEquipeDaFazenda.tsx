import type { NomeNaFazenda } from '@central/aplicacao';
import type { PessoaDaFazenda } from '@central/dominio';
import { BotaoIcone, SeloDeStatus } from '@central/ui';
import { Ellipsis } from 'lucide-react';
import { useState } from 'react';
import { CabecalhoDaPagina, MolduraDaPagina, useFazendaDaSessao } from '../../casca';
import { ConteudoDaLeitura, Entrada } from '../../comum';
import { ConvitesDaFazenda } from '../componentes/ConvitesDaFazenda.tsx';
import { GavetaDaPessoa } from '../componentes/GavetaDaPessoa.tsx';
import { PessoaSemEmailDaFazenda } from '../componentes/PessoaSemEmailDaFazenda.tsx';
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

const COLUNAS = 'md:grid md:grid-cols-[2.2fr_1.2fr_1.8fr_1.4fr_1fr_auto] md:items-center md:gap-4';

function iniciais(nome: string) {
  return nome
    .split(' ')
    .filter((parte) => parte.length > 2)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join('');
}

function Avatar({ nome, tom }: { readonly nome: string; readonly tom: 'voce' | 'outro' }) {
  const cor = tom === 'voce' ? 'bg-accent text-accent-foreground' : 'bg-secondary text-foreground';
  return (
    <span
      aria-hidden="true"
      className={`flex size-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${cor}`}
    >
      {iniciais(nome)}
    </span>
  );
}

function CabecalhoDaTabela() {
  return (
    <li
      aria-hidden="true"
      className={`hidden bg-secondary px-4 py-3 text-xs leading-4 font-semibold text-muted-foreground ${COLUNAS}`}
    >
      <span>Pessoa</span>
      <span>Papel</span>
      <span>Retiros</span>
      <span>Exceções</span>
      <span>Situação</span>
      <span className="w-10" />
    </li>
  );
}

function Excecoes({ pessoa }: { readonly pessoa: PessoaDaFazenda }) {
  if (pessoa.excecoes.length === 0) return <span className="text-sm text-muted-foreground">—</span>;
  const total = pessoa.excecoes.length;
  return (
    <span className="text-sm">
      <span className="font-medium">{total === 1 ? '1 exceção' : `${String(total)} exceções`}</span>
      <span className="block text-[13px] text-muted-foreground">{textoDasExcecoes(pessoa)}</span>
    </span>
  );
}

function LinhaDaPessoa(
  props: Linha & {
    readonly retiros: ReadonlyArray<Retiro>;
    readonly eu: string | null;
    readonly aoAbrir: () => void;
  },
) {
  const { pessoa } = props;
  const voce = pessoa.usuarioId === props.eu;
  return (
    <li className={`flex flex-col gap-3 border-t border-border px-4 py-3 ${COLUNAS}`}>
      <span className="flex items-center gap-3 font-semibold">
        <Avatar nome={props.nome} tom={voce ? 'voce' : 'outro'} />
        <span>
          {props.nome}
          {voce ? <span className="font-normal text-muted-foreground"> (você)</span> : null}
        </span>
      </span>
      <span className="text-sm">{ROTULO_DO_PERFIL[pessoa.perfil]}</span>
      <span className="text-sm text-muted-foreground">{textoDosRetiros(pessoa, props.retiros)}</span>
      <Excecoes pessoa={pessoa} />
      <span>
        <SeloDeStatus estado={pessoa.ativo ? 'ok' : 'offline'} palavra={pessoa.ativo ? 'Ativo' : 'Desativado'} />
      </span>
      {voce ? (
        <span className="w-10" />
      ) : (
        <BotaoIcone icone={Ellipsis} aria-label={`Editar ${props.nome}`} onClick={props.aoAbrir} />
      )}
    </li>
  );
}

function PessoasDeFora({ nomes }: { readonly nomes: ReadonlyArray<NomeNaFazenda> }) {
  return nomes
    .filter(({ papel }) => papel in PAPEIS_DE_FORA)
    .map(({ usuarioId, nome, papel }) => (
      <li key={usuarioId} className={`flex flex-col gap-1 border-t border-border px-4 py-3 ${COLUNAS}`}>
        <span className="flex items-center gap-3 font-semibold">
          <Avatar nome={nome} tom="outro" />
          {nome}
        </span>
        <span className="text-sm">{PAPEIS_DE_FORA[papel]}</span>
        <span className="text-sm text-muted-foreground md:col-span-4">Não é editável aqui</span>
      </li>
    ));
}

function linhasFiltradas(
  equipe: ReadonlyArray<PessoaDaFazenda>,
  nomes: ReadonlyArray<NomeNaFazenda>,
  busca: string,
): ReadonlyArray<Linha> {
  const termo = busca.trim().toLowerCase();
  return equipe
    .map((pessoa) => ({
      pessoa,
      nome: nomes.find(({ usuarioId }) => usuarioId === pessoa.usuarioId)?.nome ?? 'Pessoa sem nome',
    }))
    .filter((linha) => `${linha.nome} ${ROTULO_DO_PERFIL[linha.pessoa.perfil]}`.toLowerCase().includes(termo));
}

function TabelaDaEquipe(props: {
  readonly linhas: ReadonlyArray<Linha>;
  readonly nomes: ReadonlyArray<NomeNaFazenda>;
  readonly retiros: ReadonlyArray<Retiro>;
  readonly eu: string | null;
  readonly aoAbrir: (linha: Linha) => void;
}) {
  return (
    <ul className="border border-border bg-card">
      <CabecalhoDaTabela />
      {props.linhas.map((linha) => (
        <LinhaDaPessoa
          key={linha.pessoa.id}
          {...linha}
          retiros={props.retiros}
          eu={props.eu}
          aoAbrir={() => {
            props.aoAbrir(linha);
          }}
        />
      ))}
      <PessoasDeFora nomes={props.nomes} />
    </ul>
  );
}

export function TelaEquipeDaFazenda() {
  const { fazendaId, nome, papel } = useFazendaDaSessao();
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
      <Entrada rotulo="Buscar por nome ou papel" type="search" valor={busca} aoMudar={setBusca} />
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando a equipe">
        {({ equipe, nomes, retiros, eu }) => {
          const linhas = linhasFiltradas(equipe, nomes, busca);
          return (
            <>
              <TabelaDaEquipe
                linhas={linhas}
                nomes={nomes}
                retiros={retiros}
                eu={eu}
                aoAbrir={(linha) => {
                  setAberta(linha);
                }}
              />
              <ConvitesDaFazenda fazendaId={fazendaId} papel={papel} retiros={retiros} />
              <PessoaSemEmailDaFazenda
                fazendaId={fazendaId}
                papel={papel}
                retiros={retiros}
                aoCriar={leitura.atualizar}
              />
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
