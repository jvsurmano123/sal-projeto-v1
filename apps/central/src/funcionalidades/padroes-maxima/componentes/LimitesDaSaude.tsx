import type { ConteudoDaSaude, FaixasDaSaude, ParametrosDaSaude } from '@central/dominio';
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

function ListaDasFaixas(props: {
  readonly faixas: FaixasDaSaude;
  readonly originais: FaixasDaSaude;
  readonly aoMudar: (faixas: FaixasDaSaude) => void;
}) {
  const { faixas } = props;
  const invalidas = faixas.verde > faixas.amarelo && faixas.verde <= 100 ? 'nao' : 'sim';
  return (
    <ul aria-label="Faixas da nota de saúde">
      {ROTULOS_DAS_FAIXAS.map(([campo, rotulo]) => (
        <Linha
          key={campo}
          rotulo={rotulo}
          valor={faixas[campo]}
          original={props.originais[campo]}
          invalida={invalidas}
          aoMudar={(valor) => {
            props.aoMudar({ ...faixas, [campo]: valor });
          }}
        />
      ))}
    </ul>
  );
}

function ListaDosParametros(props: {
  readonly parametros: ParametrosDaSaude;
  readonly originais: ParametrosDaSaude;
  readonly aoMudar: (parametros: ParametrosDaSaude) => void;
}) {
  const { parametros } = props;
  const diasInvalidos = parametros.diasDeLancamentoEmDia < parametros.diasSemLancamentoZeramARotina ? 'nao' : 'sim';
  return (
    <ul aria-label="Parâmetros da nota de saúde">
      {ROTULOS_DOS_PARAMETROS.map(([campo, rotulo]) => (
        <Linha
          key={campo}
          rotulo={rotulo}
          valor={parametros[campo]}
          original={props.originais[campo]}
          invalida={campo.startsWith('dias') ? diasInvalidos : 'nao'}
          aoMudar={(valor) => {
            props.aoMudar({ ...parametros, [campo]: valor });
          }}
        />
      ))}
    </ul>
  );
}

function SemValoresProprios(props: { readonly oQue: string }) {
  return (
    <p className="border-t border-border py-2 text-sm text-muted-foreground">
      Esta versão não define {props.oQue}: o motor usa os valores iniciais.
    </p>
  );
}

export function LimitesDaSaude(props: {
  readonly conteudo: ConteudoDaSaude;
  readonly publicado: ConteudoDaSaude | null;
  readonly aoMudar: (conteudo: ConteudoDaSaude) => void;
}) {
  const { faixas, parametros } = props.conteudo;
  return (
    <Cartao titulo="Faixas e descontos da nota">
      {faixas === undefined ? (
        <SemValoresProprios oQue="as faixas" />
      ) : (
        <ListaDasFaixas
          faixas={faixas}
          originais={props.publicado?.faixas ?? faixas}
          aoMudar={(novas) => {
            props.aoMudar({ ...props.conteudo, faixas: novas });
          }}
        />
      )}
      {parametros === undefined ? (
        <SemValoresProprios oQue="os descontos" />
      ) : (
        <ListaDosParametros
          parametros={parametros}
          originais={props.publicado?.parametros ?? parametros}
          aoMudar={(novos) => {
            props.aoMudar({ ...props.conteudo, parametros: novos });
          }}
        />
      )}
      <p className="text-xs text-muted-foreground">
        O motor da nota de saúde (D3) lê estes números na versão em uso. O verde precisa ficar acima do amarelo.
      </p>
    </Cartao>
  );
}
