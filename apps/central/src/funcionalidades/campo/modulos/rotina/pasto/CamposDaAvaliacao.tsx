import { CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { CAMPO_DE_CAMPO, NUMERO_DE_CAMPO } from '../compartilhado/classes.ts';
import { EscolhaEmBotoes } from '../compartilhado/EscolhaEmBotoes.tsx';
import { GRUPOS_DA_AVALIACAO, type RascunhoDaAvaliacao } from './avaliacao.ts';

type Props = {
  readonly avaliacao: RascunhoDaAvaliacao;
  readonly mudar: (parte: Partial<RascunhoDaAvaliacao>) => void;
};

const INFESTACAO = ['0', '1', '2', '3', '4', '5'].map((valor) => ({ valor, rotulo: valor }));

export function CamposDoCapim({ avaliacao, mudar }: Props) {
  return (
    <>
      <EscolhaEmBotoes
        rotulo="Condição do pasto"
        valor={avaliacao.condicao}
        aoEscolher={(condicao) => {
          mudar({ condicao });
        }}
        opcoes={[
          { valor: 'boa', rotulo: 'Bom' },
          { valor: 'regular', rotulo: 'Regular' },
          { valor: 'ruim', rotulo: 'Degradado' },
        ]}
      />
      <NumeroComUnidade
        rotulo="Altura do capim"
        unidade="cm"
        value={avaliacao.alturaCm}
        onChange={(evento) => {
          mudar({ alturaCm: evento.target.value });
        }}
        className={NUMERO_DE_CAMPO}
      />
      <EscolhaEmBotoes
        rotulo="Invasoras · infestação 0 a 5"
        valor={avaliacao.infestacao}
        aoEscolher={(infestacao) => {
          mudar({ infestacao });
        }}
        opcoes={INFESTACAO}
      />
      <CampoDeTexto
        rotulo="Quais invasoras"
        value={avaliacao.invasoras}
        onChange={(evento) => {
          mudar({ invasoras: evento.target.value });
        }}
        className={CAMPO_DE_CAMPO}
      />
      <EscolhaEmBotoes
        rotulo="Perfil das invasoras"
        valor={avaliacao.perfilInvasoras ?? 'nenhum'}
        aoEscolher={(valor) => {
          mudar({ perfilInvasoras: valor === 'nenhum' ? null : valor });
        }}
        opcoes={[
          { valor: 'nenhum', rotulo: 'Sem' },
          { valor: 'baixa', rotulo: 'Baixa' },
          { valor: 'media', rotulo: 'Média' },
          { valor: 'alta', rotulo: 'Alta' },
        ]}
      />
    </>
  );
}

export function CamposDaEstrutura({ avaliacao, mudar }: Props) {
  return (
    <>
      <NumeroComUnidade
        rotulo="Solo exposto"
        unidade="%"
        value={avaliacao.soloExpostoPct}
        onChange={(evento) => {
          mudar({ soloExpostoPct: evento.target.value });
        }}
        className={NUMERO_DE_CAMPO}
      />
      {GRUPOS_DA_AVALIACAO.map(({ campo, rotulo, opcoes }) => (
        <EscolhaEmBotoes
          key={campo}
          rotulo={rotulo}
          valor={avaliacao[campo]}
          aoEscolher={(valor) => {
            mudar({ [campo]: valor });
          }}
          opcoes={opcoes}
        />
      ))}
      <CampoDeTexto
        rotulo="Área de agricultura? Qual cultura"
        value={avaliacao.agricultura}
        onChange={(evento) => {
          mudar({ agricultura: evento.target.value });
        }}
        className={CAMPO_DE_CAMPO}
      />
    </>
  );
}
