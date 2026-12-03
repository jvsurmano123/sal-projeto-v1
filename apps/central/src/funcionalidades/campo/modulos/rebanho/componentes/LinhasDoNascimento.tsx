import type { PacoteDoCampo } from '@central/dominio';
import { Plus } from 'lucide-react';
import { linhaEmBranco, sexoDoValor, type LinhaDeNascimento, type ValoresDoNascimento } from '../regrasDoNascimento.ts';
import { CampoDeCabecas } from './CampoDeCabecas.tsx';
import { CampoDeSelecao } from './CampoDeSelecao.tsx';

const SEXOS = [
  { valor: 'macho', rotulo: 'Macho' },
  { valor: 'femea', rotulo: 'Fêmea' },
];

type PropsLinha = {
  readonly foto: PacoteDoCampo;
  readonly linha: LinhaDeNascimento;
  readonly posicao: number;
  readonly aoMudar: (mudanca: Partial<LinhaDeNascimento>) => void;
};

function LinhaDoNascimento({ foto, linha, posicao, aoMudar }: PropsLinha) {
  const numeroDaLinha = String(posicao + 1);
  return (
    <div className="flex flex-col gap-3 border-2 border-border bg-card p-3">
      <div className="grid grid-cols-2 gap-3">
        <CampoDeSelecao
          rotulo={`Raça da linha ${numeroDaLinha}`}
          valor={linha.racaId}
          aoMudar={(racaId) => {
            aoMudar({ racaId });
          }}
          vazio="Não informar"
          opcoes={foto.racas.map((raca) => ({ valor: raca.id, rotulo: raca.nome }))}
        />
        <CampoDeSelecao
          rotulo={`Sexo da linha ${numeroDaLinha}`}
          valor={linha.sexo}
          aoMudar={(valor) => {
            aoMudar({ sexo: sexoDoValor(valor) });
          }}
          opcoes={SEXOS}
        />
      </div>
      <CampoDeCabecas
        rotulo={`Quantidade da linha ${numeroDaLinha}`}
        valor={linha.cabecas}
        aoMudar={(cabecas) => {
          aoMudar({ cabecas });
        }}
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
    <fieldset className="flex flex-col gap-3">
      <legend className="pb-1 text-base leading-5 font-semibold">Quem nasceu</legend>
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
        className="flex min-h-12 items-center justify-center gap-2 border-2 border-dashed border-input text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <Plus aria-hidden="true" size={20} />
        Adicionar raça
      </button>
    </fieldset>
  );
}
