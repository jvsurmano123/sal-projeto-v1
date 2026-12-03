import type { PacoteDoCampo, SexoDoAnimal } from '@central/dominio';
import { cn } from '@central/ui';
import { Plus } from 'lucide-react';
import { linhaEmBranco, sexoDoValor, type LinhaDeNascimento, type ValoresDoNascimento } from '../regrasDoNascimento.ts';
import { CampoDeSelecao } from '../../../componentes/CampoDeSelecao.tsx';

const SEXOS: ReadonlyArray<{ readonly valor: SexoDoAnimal; readonly sigla: string; readonly nome: string }> = [
  { valor: 'macho', sigla: 'M', nome: 'Macho' },
  { valor: 'femea', sigla: 'F', nome: 'Fêmea' },
];

type PropsLinha = {
  readonly foto: PacoteDoCampo;
  readonly linha: LinhaDeNascimento;
  readonly posicao: number;
  readonly aoMudar: (mudanca: Partial<LinhaDeNascimento>) => void;
};

type PropsSexo = {
  readonly numeroDaLinha: string;
  readonly sexo: SexoDoAnimal;
  readonly aoEscolher: (sexo: string) => void;
};

function EscolhaDoSexo({ numeroDaLinha, sexo, aoEscolher }: PropsSexo) {
  return (
    <div
      role="group"
      aria-label={`Sexo da linha ${numeroDaLinha}`}
      className="flex shrink-0 border-2 border-foreground"
    >
      {SEXOS.map(({ valor, sigla, nome }) => (
        <button
          key={valor}
          type="button"
          aria-label={nome}
          aria-pressed={sexo === valor}
          onClick={() => {
            aoEscolher(valor);
          }}
          className={cn(
            'flex size-13 items-center justify-center text-base font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-primary',
            sexo === valor ? 'bg-foreground text-background' : 'bg-card text-foreground',
          )}
        >
          {sigla}
        </button>
      ))}
    </div>
  );
}

function LinhaDoNascimento({ foto, linha, posicao, aoMudar }: PropsLinha) {
  const numeroDaLinha = String(posicao + 1);
  return (
    <div className="flex items-center gap-2">
      <CampoDeSelecao
        className="min-w-0 flex-1"
        rotulo={`Raça da linha ${numeroDaLinha}`}
        rotuloOculto
        valor={linha.racaId}
        aoMudar={(racaId) => {
          aoMudar({ racaId });
        }}
        vazio="Não informar"
        opcoes={foto.racas.map((raca) => ({ valor: raca.id, rotulo: raca.nome }))}
      />
      <EscolhaDoSexo
        numeroDaLinha={numeroDaLinha}
        sexo={linha.sexo}
        aoEscolher={(valor) => {
          aoMudar({ sexo: sexoDoValor(valor) });
        }}
      />
      <input
        type="text"
        inputMode="numeric"
        aria-label={`Quantidade da linha ${numeroDaLinha}`}
        value={linha.cabecas}
        onChange={(evento) => {
          aoMudar({ cabecas: evento.target.value });
        }}
        className="h-14 w-16 shrink-0 rounded-none border-2 border-input bg-card text-center text-xl font-semibold tabular-nums focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      />
    </div>
  );
}

export type PropsLinhasDoNascimento = {
  readonly foto: PacoteDoCampo;
  readonly valores: ValoresDoNascimento;
  readonly mudar: (mudanca: Partial<ValoresDoNascimento>) => void;
};

export function LinhasDoNascimento({ foto, valores, mudar }: PropsLinhasDoNascimento) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-2 text-base leading-5 font-semibold">Quantos nasceram (raça e sexo)</legend>
      {valores.linhas.map((linha, posicao) => (
        <LinhaDoNascimento
          key={linha.chave}
          foto={foto}
          linha={linha}
          posicao={posicao}
          aoMudar={(mudanca) => {
            mudar({ linhas: valores.linhas.map((atual) => (atual === linha ? { ...linha, ...mudanca } : atual)) });
          }}
        />
      ))}
      <button
        type="button"
        onClick={() => {
          mudar({ linhas: [...valores.linhas, linhaEmBranco(valores.proxima)], proxima: valores.proxima + 1 });
        }}
        className="flex h-12 items-center justify-center gap-2 border-2 border-dashed border-input text-base font-semibold text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <Plus aria-hidden="true" size={20} />
        Adicionar raça
      </button>
    </fieldset>
  );
}
