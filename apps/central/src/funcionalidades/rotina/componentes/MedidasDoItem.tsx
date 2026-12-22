import {
  avaliarMedidas,
  LIMITES_DA_ESCALA,
  PALAVRA_DO_RESULTADO,
  textoDoAlvo,
  type MedidaDoItem,
  type PastoDaVisita,
  type PerguntaRespondida,
} from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { Entrada, Escolha } from '../../comum';
import { medidaComErro, medidasDigitadas, SEM_PASTO, type RespostaEmEdicao } from '../dados/respostasEmEdicao.ts';

type Props = {
  readonly pergunta: PerguntaRespondida;
  readonly edicao: RespostaEmEdicao;
  readonly pastos: ReadonlyArray<PastoDaVisita>;
  readonly aoMedir: (medidas: RespostaEmEdicao['medidas']) => void;
};

const NIVEIS = Array.from({ length: LIMITES_DA_ESCALA.maximo + 1 }, (_, nivel) => String(nivel));
const ERRO_DA_MEDIDA = 'Use só números, com até 2 casas. Exemplo: 22,5';

function semA(medidas: RespostaEmEdicao['medidas'], pasto: string): RespostaEmEdicao['medidas'] {
  return Object.fromEntries(Object.entries(medidas).filter(([chave]) => chave !== pasto));
}

function ForaDoAlvo({ pergunta, edicao, pasto }: Pick<Props, 'pergunta' | 'edicao'> & { readonly pasto: string }) {
  const digitadas = medidasDigitadas({ medidas: { [pasto]: edicao.medidas[pasto] ?? '' } });
  const resultado = avaliarMedidas(pergunta, digitadas).medidas[0]?.resultado;
  if (resultado === undefined || resultado === 'sem_alvo' || resultado === 'no_alvo') return null;
  return (
    <p role="status">
      <SeloDeStatus estado="warning" palavra={PALAVRA_DO_RESULTADO[resultado]} />
    </p>
  );
}

function CampoDaMedida(props: Props & { readonly pasto: string; readonly rotulo: string }) {
  const { edicao, pasto, rotulo, aoMedir } = props;
  const unidade = props.pergunta.medida?.unidade.trim() ?? '';
  const digitado = edicao.medidas[pasto] ?? '';
  return (
    <div className="flex flex-col gap-2">
      <Entrada
        rotulo={unidade === '' ? rotulo : `${rotulo} (${unidade})`}
        valor={digitado}
        inputMode="decimal"
        autoComplete="off"
        erro={medidaComErro(digitado) ? ERRO_DA_MEDIDA : undefined}
        aoMudar={(novo) => {
          aoMedir({ ...edicao.medidas, [pasto]: novo });
        }}
      />
      <ForaDoAlvo {...props} />
    </div>
  );
}

function Escala({ pergunta, edicao, aoMedir }: Props) {
  const atual = edicao.medidas[SEM_PASTO];
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Quanto mediu?" className="grid grid-cols-6 gap-1">
        {NIVEIS.map((nivel) => (
          <button
            key={nivel}
            type="button"
            aria-label={`Nível ${nivel}`}
            aria-pressed={atual === nivel}
            onClick={() => {
              aoMedir(atual === nivel ? {} : { [SEM_PASTO]: nivel });
            }}
            className={`min-h-11 border text-base font-semibold tabular-nums ${atual === nivel ? 'border-foreground bg-foreground text-background' : 'border-input bg-card text-foreground'}`}
          >
            {nivel}
          </button>
        ))}
      </div>
      <ForaDoAlvo pergunta={pergunta} edicao={edicao} pasto={SEM_PASTO} />
    </div>
  );
}

function PorPasto(props: Props) {
  const { edicao, pastos, aoMedir } = props;
  const medidos = Object.keys(edicao.medidas);
  const livres = pastos.filter(({ id }) => !medidos.includes(id));
  return (
    <div className="flex flex-col gap-3">
      {medidos.map((pasto) => {
        const nome = pastos.find(({ id }) => id === pasto)?.nome ?? 'Pasto sem nome';
        return (
          <div key={pasto} className="flex flex-col items-start gap-1">
            <div className="w-full">
              <CampoDaMedida {...props} pasto={pasto} rotulo={nome} />
            </div>
            <button
              type="button"
              className="min-h-11 text-sm font-medium text-primary hover:underline"
              onClick={() => {
                aoMedir(semA(edicao.medidas, pasto));
              }}
            >
              {`Tirar a medida de ${nome}`}
            </button>
          </div>
        );
      })}
      {livres.length === 0 ? null : (
        <Escolha
          rotulo="Medir em qual pasto?"
          valor=""
          opcoes={[
            { valor: '', rotulo: 'Escolha o pasto' },
            ...livres.map(({ id, nome }) => ({ valor: id, rotulo: nome })),
          ]}
          aoMudar={(pasto) => {
            if (pasto !== '') aoMedir({ ...edicao.medidas, [pasto]: '' });
          }}
        />
      )}
      {pastos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Esta fazenda não tem pasto cadastrado.</p>
      ) : null}
    </div>
  );
}

function CamposDaForma(props: Props & { readonly forma: MedidaDoItem['forma'] }) {
  if (props.forma === 'escala') return <Escala {...props} />;
  if (props.forma === 'por_pasto') return <PorPasto {...props} />;
  return <CampoDaMedida {...props} pasto={SEM_PASTO} rotulo="Valor" />;
}

export function MedidasDoItem(props: Props) {
  const { medida } = props.pergunta;
  if (medida === null) return null;
  const alvo = textoDoAlvo(medida);
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 text-base font-semibold">Quanto mediu?</legend>
      {alvo === null ? null : <p className="text-sm text-muted-foreground">{alvo}</p>}
      <CamposDaForma {...props} forma={medida.forma} />
    </fieldset>
  );
}
