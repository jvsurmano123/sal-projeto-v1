import {
  avaliarMedidas,
  LIMITES_DA_ESCALA,
  PALAVRA_DO_RESULTADO,
  textoDoAlvo,
  type MedidaDoItem,
} from '@central/dominio';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CaixaDeNumero } from '../rotina/compartilhado/CaixaDeNumero.tsx';
import { EscolhaEmBotoes } from '../rotina/compartilhado/EscolhaEmBotoes.tsx';
import { opcoesDePasto } from '../rotina/compartilhado/opcoesDePasto.ts';
import { SeletorNativo } from '../rotina/compartilhado/SeletorNativo.tsx';
import { SeloDaRotina } from '../rotina/compartilhado/SeloDaRotina.tsx';
import { medidasLidas, type MedidaDigitada } from './rascunhoDoItem.ts';

const PERGUNTA = 'Quanto mediu?';
const SEM_UNIDADE = 'nº';

const NIVEIS = Array.from({ length: LIMITES_DA_ESCALA.maximo - LIMITES_DA_ESCALA.minimo + 1 }, (_, posicao) => {
  const nivel = String(LIMITES_DA_ESCALA.minimo + posicao);
  return { valor: nivel, rotulo: nivel };
});

type Props = {
  readonly medida: MedidaDoItem;
  readonly digitadas: ReadonlyArray<MedidaDigitada>;
  readonly aoMudar: (digitadas: ReadonlyArray<MedidaDigitada>) => void;
};

function unidadeDa({ unidade }: MedidaDoItem): string {
  return unidade.trim() === '' ? SEM_UNIDADE : unidade;
}

function ResultadoDaMedida({ medida, digitada }: { readonly medida: MedidaDoItem; readonly digitada: MedidaDigitada }) {
  const [avaliada] = avaliarMedidas({ medida, sugereAcao: 'nao' }, medidasLidas([digitada])).medidas;
  if (avaliada === undefined || avaliada.resultado === 'sem_alvo' || avaliada.resultado === 'no_alvo') return null;
  return (
    <p role="status">
      <SeloDaRotina tom="warning" palavra={PALAVRA_DO_RESULTADO[avaliada.resultado]} />
    </p>
  );
}

function Alvo({ medida }: { readonly medida: MedidaDoItem }) {
  const alvo = textoDoAlvo(medida);
  return alvo === null ? null : <p className="text-base leading-6">{alvo}</p>;
}

function MedidaPorPasto({ medida, digitadas, aoMudar }: Props) {
  const { campo } = useFazendaNoCampo();
  const nome = (id: string | null) => campo.foto.pastos.find((pasto) => pasto.id === id)?.nome ?? 'Pasto sem nome';
  const faltam = opcoesDePasto(campo.foto, null).filter(
    ({ valor }) => !digitadas.some(({ pastoId }) => pastoId === valor),
  );
  return (
    <div role="group" aria-label={PERGUNTA} className="flex flex-col gap-3">
      <p className="text-base leading-5 font-semibold">{PERGUNTA}</p>
      <Alvo medida={medida} />
      {digitadas.map((digitada) => (
        <div key={digitada.pastoId} className="flex flex-col items-stretch gap-1.5">
          <CaixaDeNumero
            rotulo={nome(digitada.pastoId)}
            unidade={unidadeDa(medida)}
            valor={digitada.texto}
            aoMudar={(texto) => {
              aoMudar(digitadas.map((outra) => (outra === digitada ? { ...digitada, texto } : outra)));
            }}
          />
          <ResultadoDaMedida medida={medida} digitada={digitada} />
        </div>
      ))}
      {campo.foto.pastos.length === 0 ? (
        <p className="text-base leading-6">
          Os pastos ainda não foram baixados neste celular. Escreva a medida na observação.
        </p>
      ) : (
        <SeletorNativo
          rotulo={digitadas.length === 0 ? 'Pasto medido' : 'Medir outro pasto'}
          vazio="Escolha o pasto"
          opcoes={faltam}
          valor=""
          aoEscolher={(pastoId) => {
            if (pastoId !== '') aoMudar([...digitadas, { pastoId, texto: '' }]);
          }}
        />
      )}
    </div>
  );
}

function MedidaUnica({ medida, digitadas, aoMudar }: Props) {
  const digitada = digitadas[0] ?? { pastoId: null, texto: '' };
  const mudar = (texto: string) => {
    aoMudar([{ pastoId: null, texto }]);
  };
  return (
    <div className="flex flex-col gap-1.5">
      {medida.forma === 'escala' ? (
        <EscolhaEmBotoes
          rotulo={PERGUNTA}
          segmentada
          opcoes={NIVEIS}
          valor={digitada.texto}
          aoEscolher={(nivel) => {
            mudar(nivel === digitada.texto ? '' : nivel);
          }}
        />
      ) : (
        <CaixaDeNumero rotulo={PERGUNTA} unidade={unidadeDa(medida)} valor={digitada.texto} forte aoMudar={mudar} />
      )}
      <Alvo medida={medida} />
      <ResultadoDaMedida medida={medida} digitada={digitada} />
    </div>
  );
}

export function MedidaNoCelular(props: Props) {
  return props.medida.forma === 'por_pasto' ? <MedidaPorPasto {...props} /> : <MedidaUnica {...props} />;
}
