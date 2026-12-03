import { Camera } from 'lucide-react';
import { CaixaDeNumero } from '../compartilhado/CaixaDeNumero.tsx';
import { CaixaDeTexto } from '../compartilhado/CaixaDeTexto.tsx';
import { ROTULO_DE_CAMPO } from '../compartilhado/classes.ts';
import { EscolhaEmBotoes } from '../compartilhado/EscolhaEmBotoes.tsx';
import { GRUPOS_DA_ESTRUTURA, GRUPOS_DO_SOLO, type RascunhoDaAvaliacao } from './avaliacao.ts';
import { CaixaDeEscolha, LinhaDeEscolha } from './EscolhasNativas.tsx';

type Props = {
  readonly avaliacao: RascunhoDaAvaliacao;
  readonly mudar: (parte: Partial<RascunhoDaAvaliacao>) => void;
};

const INFESTACAO = ['0', '1', '2', '3', '4', '5'].map((valor) => ({ valor, rotulo: valor }));

function CamposDeInvasoras({ avaliacao, mudar }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <EscolhaEmBotoes
        segmentada
        rotulo="Invasoras · infestação 0 a 5"
        valor={avaliacao.infestacao}
        aoEscolher={(infestacao) => {
          mudar({ infestacao });
        }}
        opcoes={INFESTACAO}
      />
      <CaixaDeTexto
        compacta
        nome="Quais invasoras"
        placeholder="Perfil: quais invasoras"
        valor={avaliacao.invasoras}
        aoMudar={(invasoras) => {
          mudar({ invasoras });
        }}
      />
      <EscolhaEmBotoes
        segmentada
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
    </div>
  );
}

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
      <CaixaDeNumero
        compacta
        rotulo="Altura"
        nome="Altura do capim"
        unidade="cm"
        valor={avaliacao.alturaCm}
        aoMudar={(alturaCm) => {
          mudar({ alturaCm });
        }}
      />
      <CamposDeInvasoras avaliacao={avaliacao} mudar={mudar} />
    </>
  );
}

export function CamposDaEstrutura({ avaliacao, mudar }: Props) {
  return (
    <>
      <div className="flex gap-2">
        <CaixaDeNumero
          compacta
          className="flex-1"
          rotulo="Solo exposto"
          unidade="%"
          valor={avaliacao.soloExpostoPct}
          aoMudar={(soloExpostoPct) => {
            mudar({ soloExpostoPct });
          }}
        />
        {GRUPOS_DO_SOLO.map(({ campo, rotulo, opcoes }) => (
          <CaixaDeEscolha
            key={campo}
            rotulo={rotulo}
            valor={avaliacao[campo]}
            opcoes={opcoes}
            aoEscolher={(valor) => {
              mudar({ [campo]: valor });
            }}
          />
        ))}
      </div>
      <section aria-label="Estrutura" className="flex flex-col gap-2">
        <h2 className={`font-body ${ROTULO_DE_CAMPO}`}>Estrutura</h2>
        <div className="flex flex-col border border-border bg-card">
          {GRUPOS_DA_ESTRUTURA.map(({ campo, rotulo, opcoes }) => (
            <LinhaDeEscolha
              key={campo}
              rotulo={rotulo}
              valor={avaliacao[campo]}
              opcoes={opcoes}
              aoEscolher={(valor) => {
                mudar({ [campo]: valor });
              }}
            />
          ))}
          <label className="flex min-h-13 items-center justify-between gap-3 px-3 text-base text-foreground">
            Área de agricultura?
            <input
              type="text"
              placeholder="Não"
              aria-label="Área de agricultura? Qual cultura"
              value={avaliacao.agricultura}
              onChange={(evento) => {
                mudar({ agricultura: evento.target.value });
              }}
              className="h-13 min-w-0 flex-1 bg-transparent text-right font-semibold outline-none placeholder:text-foreground"
            />
          </label>
        </div>
      </section>
    </>
  );
}

export function FotosDaAvaliacao() {
  return (
    <section aria-label="Fotos com localização" className="flex flex-col gap-2">
      <h2 className={`font-body ${ROTULO_DE_CAMPO}`}>Fotos com localização</h2>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled
          className="flex size-24 shrink-0 cursor-not-allowed flex-col items-center justify-center gap-1 border-2 border-dashed border-foreground bg-card text-base font-semibold text-foreground"
        >
          <Camera aria-hidden="true" size={26} />
          Tirar foto
        </button>
        <p className="text-base leading-5 text-foreground">
          Fotos com localização ainda não estão disponíveis nesta versão.
        </p>
      </div>
    </section>
  );
}
