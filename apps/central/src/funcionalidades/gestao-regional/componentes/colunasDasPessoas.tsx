import { SeloDeStatus, type ColunaDaTabela } from '@central/ui';
import type { PessoaDaEquipeMaxima } from '../tipos.ts';
import { ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA } from './acoesDaEquipeMaxima.ts';

function NomeDaPessoa(props: {
  readonly pessoa: PessoaDaEquipeMaxima;
  readonly eu: string;
  readonly aoAbrir: () => void;
}) {
  const { pessoa } = props;
  if (pessoa.usuarioId === props.eu) {
    return (
      <span className="font-semibold">
        {pessoa.nome} <span className="font-normal text-muted-foreground">(você)</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-label={`Abrir ${pessoa.nome}`}
      onClick={props.aoAbrir}
      className="text-left font-semibold text-primary hover:underline"
    >
      {pessoa.nome}
    </button>
  );
}

export function colunasDasPessoasDaEquipe(
  eu: string,
  aoAbrir: (pessoa: PessoaDaEquipeMaxima) => void,
): ColunaDaTabela<PessoaDaEquipeMaxima>[] {
  return [
    {
      id: 'pessoa',
      titulo: 'Pessoa',
      tipo: 'texto',
      ordenarPor: ({ nome }) => nome,
      celula: (pessoa) => (
        <NomeDaPessoa
          pessoa={pessoa}
          eu={eu}
          aoAbrir={() => {
            aoAbrir(pessoa);
          }}
        />
      ),
    },
    {
      id: 'papel',
      titulo: 'Papel',
      tipo: 'texto',
      ordenarPor: ({ papel }) => ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[papel],
      celula: ({ papel }) => ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[papel],
    },
    {
      id: 'regiao',
      titulo: 'Região',
      tipo: 'texto',
      ordenarPor: ({ regiao }) => regiao ?? '',
      celula: ({ regiao }) => regiao ?? <span className="text-muted-foreground">sem região</span>,
    },
    {
      id: 'situacao',
      titulo: 'Situação',
      tipo: 'texto',
      celula: ({ ativo }) => (
        <SeloDeStatus estado={ativo ? 'ok' : 'offline'} palavra={ativo ? 'Ativo' : 'Desativada'} />
      ),
    },
    {
      id: 'clientes',
      titulo: 'Clientes',
      tipo: 'numero',
      ordenarPor: ({ clientes }) => clientes,
      celula: ({ clientes }) => clientes,
    },
  ];
}
