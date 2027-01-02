import {
  medidaDoItem,
  PALAVRA_DA_SITUACAO,
  type AcaoDaVisita,
  type ItemDoRoteiroDeVisita,
  type RespostaDoItem,
  type RespostaDoRoteiro,
} from '@central/dominio';
import { BotaoDeCampo, cn } from '@central/ui';
import { useState } from 'react';
import { FotoDoLancamento } from '../../componentes/FotoDoLancamento.tsx';
import { useFotoEmRascunho, useRascunho } from '../../dados/rascunhosDoCampo.tsx';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { AvisoDeErro } from '../rotina/compartilhado/AvisoDeErro.tsx';
import { CaixaDeTextoLongo } from '../rotina/compartilhado/CaixaDeTextoLongo.tsx';
import { EscolhaEmBotoes } from '../rotina/compartilhado/EscolhaEmBotoes.tsx';
import { SeloDaRotina, type TomDoSelo } from '../rotina/compartilhado/SeloDaRotina.tsx';
import { AcoesDoItem } from './AcoesDoItem.tsx';
import { AvisoDeEspaco } from './AvisoDeEspaco.tsx';
import { MedidaNoCelular } from './MedidaNoCelular.tsx';
import { chaveDaParte, chaveDoItem, useFaltaSalvarNoItem } from './naoSalvos.ts';
import { AvisoSoNaMemoria, SeloNaoSalvo } from './NaoSalvosDaVisita.tsx';
import {
  esquemaDoRascunho,
  oQueFaltaNoItem,
  payloadDoItem,
  rascunhoInicial,
  rascunhoSeMudou,
  type RascunhoDoItem,
} from './rascunhoDoItem.ts';
import { SugestaoDoItem } from './SugestaoDoItem.tsx';
import { useRespostaComFoto } from './useRespostaComFoto.ts';

const RESPOSTAS: ReadonlyArray<{ readonly valor: RespostaDoRoteiro; readonly rotulo: string }> = [
  { valor: 'ok', rotulo: PALAVRA_DA_SITUACAO.ok },
  { valor: 'atencao', rotulo: PALAVRA_DA_SITUACAO.atencao },
  { valor: 'problema', rotulo: PALAVRA_DA_SITUACAO.problema },
];

export const TOM_DA_SITUACAO: Readonly<Record<RespostaDoRoteiro, TomDoSelo>> = {
  ok: 'ok',
  atencao: 'warning',
  problema: 'danger',
};

type Props = {
  readonly visitaId: string;
  readonly item: ItemDoRoteiroDeVisita;
  readonly resposta: RespostaDoItem | undefined;
  readonly aberto: boolean;
  readonly acoes: ReadonlyArray<AcaoDaVisita>;
  readonly aoAbrir: () => void;
  readonly aoSalvar: () => void;
};

function SeloDaResposta({ resposta }: Pick<Props, 'resposta'>) {
  const situacao = resposta?.situacao ?? null;
  if (situacao === null) return <span className="shrink-0 text-base text-muted-foreground">a fazer</span>;
  return (
    <span className="shrink-0">
      <SeloDaRotina tom={TOM_DA_SITUACAO[situacao]} palavra={PALAVRA_DA_SITUACAO[situacao]} />
    </span>
  );
}

function FotosGuardadas({ quantas }: { readonly quantas: number }) {
  if (quantas === 0) return null;
  const texto = quantas === 1 ? '1 foto já tirada neste item.' : `${String(quantas)} fotos já tiradas neste item.`;
  return <p className="text-base leading-6">{texto}</p>;
}

function useResponderItem({ visitaId, item, resposta, aoSalvar }: Omit<Props, 'aberto' | 'aoAbrir' | 'acoes'>) {
  const { agora } = useCasosDoCampo();
  const { estado, foto, salvando, reiniciar, responder } = useRespostaComFoto(
    useFotoEmRascunho(chaveDaParte(visitaId, item.id, 'foto')),
  );
  const guardado = useRascunho(chaveDaParte(visitaId, item.id, 'resposta'), esquemaDoRascunho);
  const inicial = rascunhoInicial(item, resposta);
  const rascunho = guardado.valor ?? inicial;
  const guardadas = resposta?.quantidadeDeFotos ?? 0;
  const mudar = (campos: Partial<RascunhoDoItem>) => {
    reiniciar();
    guardado.mudar(rascunhoSeMudou({ ...rascunho, ...campos }, inicial));
  };
  async function salvar() {
    const payload = payloadDoItem({ visitaId, item, rascunho, anterior: resposta, agora: agora() });
    if (payload === null || !(await responder(payload))) return;
    guardado.mudar(null);
    aoSalvar();
  }
  const falta = oQueFaltaNoItem(item, rascunho, { nova: foto.foto, guardadas });
  return { estado, foto, salvando, rascunho, guardadas, mudar, salvar, falta };
}

function FormularioDoItem(props: Omit<Props, 'aberto' | 'aoAbrir'>) {
  const { visitaId, item, acoes } = props;
  const { estado, foto, salvando, rascunho, guardadas, mudar, salvar, falta } = useResponderItem(props);
  const medida = medidaDoItem(item);
  return (
    <div className="flex flex-col gap-4 pt-3">
      {medida === null ? null : (
        <MedidaNoCelular
          medida={medida}
          digitadas={rascunho.medidas}
          aoMudar={(medidas) => {
            mudar({ medidas });
          }}
        />
      )}
      <SugestaoDoItem
        item={item}
        rascunho={rascunho}
        aoAceitar={() => {
          mudar({ situacao: 'atencao' });
        }}
      />
      <EscolhaEmBotoes
        rotulo="Como está?"
        segmentada
        opcoes={RESPOSTAS}
        valor={rascunho.situacao}
        aoEscolher={(situacao) => {
          mudar({ situacao });
        }}
      />
      <CaixaDeTextoLongo
        rotulo="O que você viu (opcional)"
        valor={rascunho.observacao}
        aoMudar={(observacao) => {
          mudar({ observacao });
        }}
      />
      <AvisoDeEspaco />
      <FotosGuardadas quantas={guardadas} />
      <FotoDoLancamento rotulo="Foto" foto={foto.foto} aoTrocar={foto.escolher} />
      <AvisoSoNaMemoria inicioDaChave={chaveDoItem(visitaId, item.id)} />
      <AcoesDoItem visitaId={visitaId} item={item} acoes={acoes} />
      <BotaoDeCampo
        onClick={() => {
          void salvar();
        }}
        {...(falta === undefined ? {} : { oQueFalta: falta })}
        {...(salvando ? { carregando: true } : {})}
      >
        Salvar item
      </BotaoDeCampo>
      <AvisoDeErro estado={estado} />
    </div>
  );
}

export function ItemDoRoteiro(props: Props) {
  const { visitaId, item, resposta, aberto, aoAbrir, aoSalvar } = props;
  const falta = useFaltaSalvarNoItem(visitaId, item.id);
  const [trocada, setTrocada] = useState<'sim' | 'nao'>('nao');
  return (
    <li className={cn('flex flex-col bg-card p-4', aberto ? 'border-2 border-foreground' : 'border border-border')}>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={aoAbrir}
        className="flex min-h-12 items-center justify-between gap-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <span className="min-w-0 text-base leading-6 font-semibold break-words">{item.pergunta}</span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <SeloDaResposta resposta={resposta} />
          {!aberto && falta !== null ? <SeloNaoSalvo /> : null}
        </span>
      </button>
      <p role="status" className="text-base leading-6">
        {!aberto && trocada === 'sim' ? 'Resposta trocada. Vale a última.' : null}
      </p>
      {!aberto && falta !== null ? <p className="text-base leading-6">{falta}</p> : null}
      {aberto ? (
        <FormularioDoItem
          {...props}
          aoSalvar={() => {
            setTrocada(resposta === undefined ? 'nao' : 'sim');
            aoSalvar();
          }}
        />
      ) : null}
    </li>
  );
}
