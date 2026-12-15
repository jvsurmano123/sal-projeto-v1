import {
  FAIXAS_INICIAIS_DA_SAUDE,
  PARAMETROS_INICIAIS_DA_SAUDE,
  type ConteudoDaSaude,
  type FaixasDaSaude,
  type ParametrosDaSaude,
} from '@central/dominio';
import { Cartao } from '../../comum';
import { CelulaEditavel } from './CelulaEditavel.tsx';

type CampoDaFaixa = keyof FaixasDaSaude;
type CampoDoParametro = keyof ParametrosDaSaude;

const ROTULOS_DAS_FAIXAS: ReadonlyArray<readonly [CampoDaFaixa, string]> = [
  ['verde', 'Nota mínima para verde'],
  ['amarelo', 'Nota mínima para amarelo'],
];

const ROTULOS_DOS_PARAMETROS: ReadonlyArray<readonly [CampoDoParametro, string]> = [
  ['alertaCritico', 'Pontos tirados por alerta crítico'],
  ['alertaDeAtencao', 'Pontos tirados por alerta de atenção'],
  ['diasDeLancamentoEmDia', 'Dias sem lançamento ainda em dia'],
  ['diasSemLancamentoZeramARotina', 'Dias sem lançamento que zeram a rotina'],
  ['acaoVencida', 'Pontos tirados por ação vencida'],
];

export function faixasDaSaude(conteudo: ConteudoDaSaude): FaixasDaSaude {
  return conteudo.faixas ?? FAIXAS_INICIAIS_DA_SAUDE;
}

export function parametrosDaSaude(conteudo: ConteudoDaSaude): ParametrosDaSaude {
  return conteudo.parametros ?? PARAMETROS_INICIAIS_DA_SAUDE;
}

function Linha(props: {
  readonly rotulo: string;
  readonly valor: number;
  readonly original: number;
  readonly invalida: 'sim' | 'nao';
  readonly aoMudar: (valor: number) => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-sm">
      <span>{props.rotulo}</span>
      <CelulaEditavel
        rotulo={props.rotulo}
        valor={props.valor}
        original={props.original}
        casas={0}
        invalida={props.invalida}
        aoMudar={props.aoMudar}
      />
    </li>
  );
}

export function LimitesDaSaude(props: {
  readonly conteudo: ConteudoDaSaude;
  readonly publicado: ConteudoDaSaude | null;
  readonly aoMudar: (conteudo: ConteudoDaSaude) => void;
}) {
  const faixas = faixasDaSaude(props.conteudo);
  const parametros = parametrosDaSaude(props.conteudo);
  const faixasOriginais = props.publicado === null ? faixas : faixasDaSaude(props.publicado);
  const parametrosOriginais = props.publicado === null ? parametros : parametrosDaSaude(props.publicado);
  const faixasInvalidas = faixas.verde > faixas.amarelo && faixas.verde <= 100 ? 'nao' : 'sim';
  const diasInvalidos = parametros.diasDeLancamentoEmDia < parametros.diasSemLancamentoZeramARotina ? 'nao' : 'sim';
  return (
    <Cartao titulo="Faixas e descontos da nota">
      <ul aria-label="Faixas da nota de saúde">
        {ROTULOS_DAS_FAIXAS.map(([campo, rotulo]) => (
          <Linha
            key={campo}
            rotulo={rotulo}
            valor={faixas[campo]}
            original={faixasOriginais[campo]}
            invalida={faixasInvalidas}
            aoMudar={(valor) => {
              props.aoMudar({ ...props.conteudo, faixas: { ...faixas, [campo]: valor } });
            }}
          />
        ))}
      </ul>
      <ul aria-label="Parâmetros da nota de saúde">
        {ROTULOS_DOS_PARAMETROS.map(([campo, rotulo]) => (
          <Linha
            key={campo}
            rotulo={rotulo}
            valor={parametros[campo]}
            original={parametrosOriginais[campo]}
            invalida={campo.startsWith('dias') ? diasInvalidos : 'nao'}
            aoMudar={(valor) => {
              props.aoMudar({ ...props.conteudo, parametros: { ...parametros, [campo]: valor } });
            }}
          />
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        O motor da nota de saúde (D3) lê estes números na versão em uso. O verde precisa ficar acima do amarelo.
      </p>
    </Cartao>
  );
}
