import type { DadosDoCadastroEmMassaDaTelaDeRebanho } from '@central/aplicacao';
import { cn } from '@central/ui';
import { X } from 'lucide-react';
import { erroDoNome, linhaEstaVazia, type CampoDoCadastro, type LinhaDoCadastro } from './cadastroEmMassa.ts';

const ENTRADA = 'h-10 w-full border border-input bg-card px-2 text-sm text-foreground';

type Aoalterar = (indice: number, campo: CampoDoCadastro, valor: string) => void;

function Entrada(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly alinhamento?: 'direita' | undefined;
  readonly erro?: string | undefined;
  readonly dica?: string | undefined;
  readonly aoMudar: (valor: string) => void;
}) {
  return (
    <input
      aria-label={props.rotulo}
      placeholder={props.dica}
      value={props.valor}
      aria-invalid={props.erro === undefined ? undefined : true}
      onChange={(evento) => {
        props.aoMudar(evento.target.value);
      }}
      className={cn(
        ENTRADA,
        props.alinhamento === 'direita' && 'text-right tabular-nums',
        props.erro !== undefined && 'border-2 border-destructive',
      )}
    />
  );
}

function Escolha(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly opcoes: readonly Opcao[];
  readonly aoMudar: (valor: string) => void;
}) {
  return (
    <select
      aria-label={props.rotulo}
      value={props.valor}
      onChange={(evento) => {
        props.aoMudar(evento.target.value);
      }}
      className={ENTRADA}
    >
      <option value="" />
      {props.opcoes.map((opcao) => (
        <option key={opcao.valor} value={opcao.valor} disabled={opcao.bloqueada === 'sim'}>
          {opcao.rotulo}
        </option>
      ))}
    </select>
  );
}

type Opcao = { readonly valor: string; readonly rotulo: string; readonly bloqueada: 'sim' | 'nao' };

function simples(valores: readonly string[]): readonly Opcao[] {
  return valores.map((valor) => ({ valor, rotulo: valor, bloqueada: 'nao' }));
}

type ColunaDaGrade = {
  readonly campo: CampoDoCadastro;
  readonly rotulo: string;
  readonly tipo: 'texto' | 'numero' | 'escolha';
  readonly opcoes: (referencia: DadosDoCadastroEmMassaDaTelaDeRebanho) => readonly Opcao[];
};

const SEM_OPCOES = (): readonly Opcao[] => [];

const COLUNAS: readonly ColunaDaGrade[] = [
  { campo: 'nome', rotulo: 'Nome do lote', tipo: 'texto', opcoes: SEM_OPCOES },
  { campo: 'cabecas', rotulo: 'Cabeças', tipo: 'numero', opcoes: SEM_OPCOES },
  {
    campo: 'pasto',
    rotulo: 'Pasto',
    tipo: 'escolha',
    opcoes: (referencia) =>
      referencia.pastos.map((item) => ({
        valor: item.nome,
        rotulo: item.ocupadoPor === null ? item.nome : `${item.nome} · ocupado`,
        bloqueada: item.ocupadoPor === null ? 'nao' : 'sim',
      })),
  },
  { campo: 'categoria', rotulo: 'Categoria', tipo: 'escolha', opcoes: (referencia) => simples(referencia.categorias) },
  { campo: 'sexo', rotulo: 'Sexo', tipo: 'escolha', opcoes: (referencia) => simples(referencia.sexos) },
  { campo: 'era', rotulo: 'Era', tipo: 'texto', opcoes: SEM_OPCOES },
  { campo: 'raca', rotulo: 'Raça', tipo: 'escolha', opcoes: (referencia) => simples(referencia.racas) },
  { campo: 'peso', rotulo: 'Peso (kg)', tipo: 'numero', opcoes: SEM_OPCOES },
  {
    campo: 'suplemento',
    rotulo: 'Suplemento',
    tipo: 'escolha',
    opcoes: (referencia) => simples(referencia.suplementos),
  },
];

const DICA_DA_LINHA_VAZIA = 'Linha vazia · preencha nome, cabeças, pasto, categoria, sexo e peso';

function CelulaDaLinha(props: {
  readonly coluna: ColunaDaGrade;
  readonly linha: LinhaDoCadastro;
  readonly indice: number;
  readonly erro: string | undefined;
  readonly referencia: DadosDoCadastroEmMassaDaTelaDeRebanho;
  readonly aoAlterar: Aoalterar;
}) {
  const { coluna, linha } = props;
  const rotulo = `${coluna.rotulo}, linha ${String(props.indice + 1)}`;
  const aoMudar = (valor: string) => {
    props.aoAlterar(props.indice, coluna.campo, valor);
  };
  if (coluna.tipo === 'escolha') {
    return (
      <Escolha rotulo={rotulo} valor={linha[coluna.campo]} opcoes={coluna.opcoes(props.referencia)} aoMudar={aoMudar} />
    );
  }
  const nome = coluna.campo === 'nome';
  return (
    <>
      <Entrada
        rotulo={rotulo}
        valor={linha[coluna.campo]}
        alinhamento={coluna.tipo === 'numero' ? 'direita' : undefined}
        erro={nome ? props.erro : undefined}
        dica={nome && linhaEstaVazia(linha) ? DICA_DA_LINHA_VAZIA : undefined}
        aoMudar={aoMudar}
      />
      {nome && props.erro !== undefined ? (
        <p role="alert" className="pt-1 text-xs leading-4 text-destructive">
          {props.erro}
        </p>
      ) : null}
    </>
  );
}

function LinhaDaGrade(props: {
  readonly indice: number;
  readonly linhas: readonly LinhaDoCadastro[];
  readonly referencia: DadosDoCadastroEmMassaDaTelaDeRebanho;
  readonly aoAlterar: Aoalterar;
  readonly aoRemover: (indice: number) => void;
}) {
  const linha = props.linhas[props.indice];
  if (linha === undefined) return null;
  const erro = erroDoNome(props.indice, props.linhas, props.referencia);
  return (
    <tr className={cn('border-t border-border align-top', erro !== undefined && 'bg-status-danger-soft')}>
      <th scope="row" className="px-2 py-2 text-left text-muted-foreground">
        {props.indice + 1}
      </th>
      {COLUNAS.map((coluna) => (
        <td key={coluna.campo} className="p-1">
          <CelulaDaLinha
            coluna={coluna}
            linha={linha}
            indice={props.indice}
            erro={erro}
            referencia={props.referencia}
            aoAlterar={props.aoAlterar}
          />
        </td>
      ))}
      <td className="p-1">
        <button
          type="button"
          aria-label={`Remover a linha ${String(props.indice + 1)}`}
          onClick={() => {
            props.aoRemover(props.indice);
          }}
          className="flex size-10 cursor-pointer items-center justify-center text-muted-foreground hover:bg-secondary"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </td>
    </tr>
  );
}

const TITULOS = [
  '#',
  'Nome do lote *',
  'Cabeças *',
  'Pasto *',
  'Categoria *',
  'Sexo *',
  'Era',
  'Raça',
  'Peso (kg)',
  'Suplemento',
  '',
];

export function GradeDoCadastro(props: {
  readonly linhas: readonly LinhaDoCadastro[];
  readonly referencia: DadosDoCadastroEmMassaDaTelaDeRebanho;
  readonly aoAlterar: Aoalterar;
  readonly aoRemover: (indice: number) => void;
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Lotes a cadastrar" className="w-full min-w-[1100px] border-collapse text-sm">
        <thead className="bg-secondary text-xs font-semibold text-muted-foreground">
          <tr>
            {TITULOS.map((titulo, posicao) => (
              <th key={`${titulo}-${String(posicao)}`} scope="col" className="px-2 py-2 text-left">
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.linhas.map((_linha, indice) => (
            <LinhaDaGrade
              key={indice}
              indice={indice}
              linhas={props.linhas}
              referencia={props.referencia}
              aoAlterar={props.aoAlterar}
              aoRemover={props.aoRemover}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
