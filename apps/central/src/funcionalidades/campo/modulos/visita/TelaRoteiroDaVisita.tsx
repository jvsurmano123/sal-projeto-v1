import type { ItemDoRoteiroDeVisita, VisitaNoAparelho } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { ClipboardList, SearchX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { z } from 'zod';
import { EstadoDoCampo } from '../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useRascunho } from '../../dados/rascunhosDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { AvisoDeErro } from '../rotina/compartilhado/AvisoDeErro.tsx';
import { CaixaDeTexto } from '../rotina/compartilhado/CaixaDeTexto.tsx';
import { useLancar } from '../rotina/compartilhado/useLancar.ts';
import { AntesDeEntrar } from './AntesDeEntrar.tsx';
import { useVisita } from './dadosDaVisita.ts';
import { ItemDoRoteiro } from './ItemDoRoteiro.tsx';
import { chaveDaObservacao } from './naoSalvos.ts';
import { AvisoSoNaMemoria, SeloNaoSalvo } from './NaoSalvosDaVisita.tsx';
import { respondidosNoRoteiro, useRoteiroDaVisita, type RespostasNoCelular } from './roteiroNoCelular.ts';

export const prancheta = 'T-104' as const;

const TEXTO = z.string();

function useFocoNaVolta<T extends HTMLElement>(seletor: string | null) {
  const lugar = useRef<T>(null);
  useEffect(() => {
    if (seletor !== null) lugar.current?.querySelector<HTMLElement>(seletor)?.focus();
  }, [seletor]);
  return lugar;
}

function Progresso({ feitos, total }: { readonly feitos: number; readonly total: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-titulo-2 font-semibold">Roteiro</h2>
        <p className="text-lg font-semibold tabular-nums">{`${String(feitos)} de ${String(total)}`}</p>
      </div>
      <progress
        aria-label="Itens do roteiro respondidos"
        value={feitos}
        max={Math.max(total, 1)}
        className="h-1.5 w-full appearance-none bg-secondary [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:bg-primary"
      />
    </div>
  );
}

function Observacao({ visitaId }: { readonly visitaId: string }) {
  const { agora } = useCasosDoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const { valor, mudar } = useRascunho(chaveDaObservacao(visitaId), TEXTO);
  const texto = valor ?? '';
  const [busca] = useSearchParams();
  const lugar = useFocoNaVolta<HTMLElement>(busca.get('parte') === 'observacao' ? 'input' : null);
  return (
    <section ref={lugar} aria-label="Observação" className="flex flex-col gap-3">
      <CaixaDeTexto
        rotulo="Observação"
        limite="sem_limite"
        placeholder="O que você viu na fazenda"
        valor={texto}
        aoMudar={(novo) => {
          reiniciar();
          mudar(novo === '' ? null : novo);
        }}
      />
      <BotaoDeCampo
        onClick={() => {
          void enviar({
            tipo: 'observacao',
            payload: { visitaId, texto: texto.trim(), em: new Date(agora()).toISOString() },
          }).then((id) => {
            if (id !== null) mudar(null);
          });
        }}
        {...(texto.trim() === '' ? { oQueFalta: 'Escreva a observação' } : {})}
        {...(estado.tipo === 'salvando' ? { carregando: true } : {})}
        {...(estado.tipo === 'salvo' ? { confirmacao: 'Observação salva' } : {})}
      >
        Salvar observação
      </BotaoDeCampo>
      <AvisoDeErro estado={estado} />
      {texto.trim() === '' ? null : (
        <p>
          <SeloNaoSalvo />
        </p>
      )}
      <AvisoSoNaMemoria inicioDaChave={chaveDaObservacao(visitaId)} />
    </section>
  );
}

type PropsDoRoteiro = {
  readonly visita: VisitaNoAparelho;
  readonly itens: ReadonlyArray<ItemDoRoteiroDeVisita>;
  readonly respostas: RespostasNoCelular;
};

function ItensDoRoteiro({ visita, itens, respostas }: PropsDoRoteiro) {
  const [busca] = useSearchParams();
  const pedido = busca.get('item');
  const [aberto, setAberto] = useState<string | null>(pedido);
  const lista = useFocoNaVolta<HTMLUListElement>(pedido === null ? null : '[aria-expanded="true"]');
  return (
    <ul ref={lista} aria-label="Itens do roteiro" className="flex flex-col gap-2">
      {itens.map((item) => (
        <ItemDoRoteiro
          key={item.id}
          visitaId={visita.visitaId}
          item={item}
          resposta={respostas.get(item.id)}
          acoes={visita.acoes.filter(({ itemId }) => itemId === item.id)}
          aberto={aberto === item.id}
          aoAbrir={() => {
            setAberto(aberto === item.id ? null : item.id);
          }}
          aoSalvar={() => {
            setAberto(null);
          }}
        />
      ))}
    </ul>
  );
}

function Roteiro({ visita }: { readonly visita: VisitaNoAparelho }) {
  const { roteiro, respostas } = useRoteiroDaVisita(visita);
  const { feitos, total } = respondidosNoRoteiro(roteiro, respostas);
  const [busca] = useSearchParams();
  const inicioAberto = respostas.size === 0 || busca.get('parte') === 'preparo';
  return (
    <>
      <AntesDeEntrar
        visitaId={visita.visitaId}
        geradasAgora={visita.acoes.map(({ acaoId }) => acaoId)}
        inicio={inicioAberto ? 'aberto' : 'recolhido'}
      />
      {roteiro.tipo === 'nao_baixado' ? (
        <EstadoDoCampo icone={ClipboardList} titulo="Roteiro ainda não baixado">
          O roteiro aparece quando o celular sincronizar esta fazenda. GPS, fotos, observações e km já ficam no
          aparelho.
        </EstadoDoCampo>
      ) : null}
      {roteiro.tipo === 'sem_roteiro' ? (
        <EstadoDoCampo icone={ClipboardList} titulo="Sem roteiro">
          Ainda não há roteiro publicado nos Padrões Máxima. Registre observações e fotos.
        </EstadoDoCampo>
      ) : null}
      {roteiro.tipo === 'pronto' ? (
        <>
          <Progresso feitos={feitos} total={total} />
          <ItensDoRoteiro visita={visita} itens={roteiro.itens} respostas={respostas} />
        </>
      ) : null}
    </>
  );
}

export function TelaRoteiroDaVisita() {
  const navegar = useNavigate();
  const { visitaId } = useParams();
  const { fazendaId, nomeDaFazenda } = useFazendaNoCampo();
  const visita = useVisita(visitaId);
  if (visita === null) {
    return (
      <TelaDoCampo titulo="Visita" voltarPara={`/campo/${fazendaId}/visita`}>
        <EstadoDoCampo icone={SearchX} titulo="Visita não encontrada neste celular">
          Abra a visita pela agenda de hoje ou como avulsa.
        </EstadoDoCampo>
      </TelaDoCampo>
    );
  }
  return (
    <TelaDoCampo
      titulo={`Visita · ${nomeDaFazenda}`}
      subtitulo={visita.objetivo}
      voltarPara={`/campo/${fazendaId}/visita`}
      rodape={
        <div className="border-t border-border bg-card px-4 pt-3 pb-4">
          <BotaoDeCampo
            className="w-full"
            onClick={() => {
              void navegar(`/campo/${fazendaId}/visita/${visita.visitaId}/saida`);
            }}
          >
            Ir para a saída
          </BotaoDeCampo>
        </div>
      }
    >
      {visita.encerradaEm === null ? null : (
        <p role="status" className="border-l-3 border-status-ok bg-status-ok-soft p-3 text-base leading-6">
          Visita encerrada neste celular.
        </p>
      )}
      <Roteiro visita={visita} />
      <Observacao visitaId={visita.visitaId} />
    </TelaDoCampo>
  );
}
