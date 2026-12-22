import {
  PALAVRA_DA_SITUACAO,
  textoDasMedidas,
  type AlertaNoPreparo,
  type ItemNoRelatorio,
  type PreparoDaVisita,
} from '@central/dominio';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useId, useState } from 'react';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { diaEMes } from '../rotina/compartilhado/dia.ts';
import { SeloDaRotina } from '../rotina/compartilhado/SeloDaRotina.tsx';
import { AcoesDoPreparo } from './AcoesDoPreparo.tsx';
import { diaNoFuso, horaNaFazenda } from './dadosDaVisita.ts';
import { TOM_DA_SITUACAO } from './ItemDoRoteiro.tsx';
import { useReaberturasNaoSalvas } from './naoSalvos.ts';
import { SeloNaoSalvo } from './NaoSalvosDaVisita.tsx';
import { usePreparo } from './preparoNoCelular.ts';

const TITULO = 'font-body text-lg leading-6 font-semibold';

const SEM_HISTORICO =
  'Sem o histórico neste celular. Ele aparece quando sincronizar. A visita pode ser feita assim mesmo.';

function ItemPendente({ item }: { readonly item: ItemNoRelatorio }) {
  const detalhe = [textoDasMedidas(item), item.observacao].filter((parte) => parte.trim() !== '').join(' · ');
  return (
    <li className="flex flex-col gap-1.5">
      <p className="text-base leading-6 font-semibold break-words">{item.pergunta}</p>
      {item.situacao === null ? null : (
        <p>
          <SeloDaRotina tom={TOM_DA_SITUACAO[item.situacao]} palavra={PALAVRA_DA_SITUACAO[item.situacao]} />
        </p>
      )}
      {detalhe === '' ? null : <p className="text-base leading-6 break-words">{detalhe}</p>}
    </li>
  );
}

function UltimaVisita({ ultima }: Pick<PreparoDaVisita, 'ultima'>) {
  if (ultima === null) {
    return <p className="text-base leading-6">Nenhuma visita entregue antes desta.</p>;
  }
  return (
    <section aria-label="Última visita" className="flex flex-col gap-3">
      <h3 className={TITULO}>{`Última visita · ${diaEMes(ultima.dia)}`}</h3>
      <p className="text-base leading-6 break-words whitespace-pre-line">{ultima.resumo}</p>
      {ultima.itens === null ? (
        <p className="text-base leading-6">Não foi possível ler as respostas da última visita. Avise a Máxima.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {ultima.itens.map((item) => (
            <ItemPendente key={item.chave} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

function AlertasAbertos({ alertas }: { readonly alertas: ReadonlyArray<AlertaNoPreparo> }) {
  const { campo } = useFazendaNoCampo();
  if (alertas.length === 0) return null;
  return (
    <section aria-label="Alertas abertos" className="flex flex-col gap-3">
      <h3 className={TITULO}>Alertas abertos</h3>
      <ul className="flex flex-col gap-3">
        {alertas.map(({ id, titulo, detalhe, gravidade, abertoEm }) => (
          <li key={id} className="flex flex-col gap-1.5 border-t border-border pt-3">
            <p className="text-base leading-6 font-semibold break-words">{titulo}</p>
            <p>
              <SeloDaRotina
                tom={gravidade === 'critico' ? 'danger' : 'warning'}
                palavra={gravidade === 'critico' ? 'Crítico' : 'Atenção'}
              />
            </p>
            <p className="text-base leading-6 break-words">
              {[detalhe, `desde ${diaNoFuso(abertoEm, campo.foto.fuso)}`].filter((parte) => parte !== '').join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Props = {
  readonly visitaId: string | null;
  readonly geradasAgora: ReadonlyArray<string>;
  readonly inicio: 'aberto' | 'recolhido';
};

function Preparo({ preparo, visitaId, geradasAgora, inicio }: Props & { readonly preparo: PreparoDaVisita }) {
  const { campo } = useFazendaNoCampo();
  const { fuso } = campo.foto;
  const conteudoId = useId();
  const [estado, setEstado] = useState(inicio);
  const aberto = estado === 'aberto';
  const temNaoSalvo = useReaberturasNaoSalvas().length > 0;
  const Seta = aberto ? ChevronUp : ChevronDown;
  return (
    <>
      <h2 className="font-display text-titulo-2 font-semibold">
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls={conteudoId}
          onClick={() => {
            setEstado(aberto ? 'recolhido' : 'aberto');
          }}
          className="flex min-h-12 w-full items-center justify-between gap-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Antes de entrar
          {!aberto && temNaoSalvo ? <SeloNaoSalvo /> : null}
          <Seta aria-hidden="true" size={24} className="shrink-0" />
        </button>
      </h2>
      <p className="text-base leading-6 text-muted-foreground">
        {`Baixado em ${diaNoFuso(preparo.geradoEm, fuso)} às ${horaNaFazenda(Date.parse(preparo.geradoEm), fuso)}`}
      </p>
      <div id={conteudoId} hidden={!aberto} className={aberto ? 'flex flex-col gap-4' : undefined}>
        {aberto ? (
          <>
            <UltimaVisita ultima={preparo.ultima} />
            <AcoesDoPreparo preparo={preparo} visitaId={visitaId} geradasAgora={geradasAgora} />
            <AlertasAbertos alertas={preparo.alertas} />
          </>
        ) : null}
      </div>
    </>
  );
}

export function AntesDeEntrar(props: Props) {
  const preparo = usePreparo();
  return (
    <section aria-label="Antes de entrar" className="flex flex-col gap-3 border border-border bg-card p-4">
      {preparo === null ? (
        <>
          <h2 className="font-display text-titulo-2 font-semibold">Antes de entrar</h2>
          <p className="text-base leading-6">{SEM_HISTORICO}</p>
        </>
      ) : (
        <Preparo key={props.inicio} {...props} preparo={preparo} />
      )}
    </section>
  );
}
