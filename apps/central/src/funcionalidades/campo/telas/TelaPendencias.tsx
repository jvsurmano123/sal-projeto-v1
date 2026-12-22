import type { ErroDeDescartar, ItemDaFila } from '@central/aplicacao';
import { cn } from '@central/ui';
import { CircleX, CloudUpload, Download, Inbox, LoaderCircle, WifiOff } from 'lucide-react';
import { useRef, useState } from 'react';
import { CartaoDaPendencia, type AcoesDoCartao } from '../componentes/CartaoDaPendencia.tsx';
import { DialogoDeDescarte } from '../componentes/DialogoDeDescarte.tsx';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { esperaOutraConta, filaDeOutrasPessoas } from '../componentes/estadoDaFaixa.ts';
import { FilaDeOutrasPessoas } from '../componentes/FilaDeOutrasPessoas.tsx';
import { FotosNasPendencias } from '../componentes/FotosNasPendencias.tsx';
import { useFocoNoTitulo } from '../componentes/pronto/useFocoNoTitulo.ts';
import { TelaDoCampo } from '../componentes/TelaDoCampo.tsx';
import { descricaoDoLancamento } from '../componentes/descricaoDoLancamento.ts';
import { Gaveta } from '../../comum/componentes/Gaveta.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { baixarPendencias } from '../dados/baixarPendencias.ts';
import { useFotosDoCampo } from '../dados/useFotosDoCampo.ts';
import { useTentarDeNovo, type TentativaDeEnvio } from '../dados/useTentarDeNovo.ts';
import { podeCorrigir } from './correcao/tiposCorrigiveis.ts';

export const prancheta = 'T-592' as const;

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';
const AVISO_OFFLINE =
  'flex items-start gap-2.5 border border-status-offline bg-status-offline-soft p-3 text-base leading-5 text-status-offline';
const BOTAO_ENVIAR =
  'flex h-16 w-full items-center justify-center gap-2.5 bg-primary text-lg leading-5.5 font-semibold text-primary-foreground active:scale-[0.98] active:bg-success aria-disabled:opacity-85 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

const ERRO_AO_DESCARTAR: Readonly<Record<ErroDeDescartar['codigo'], string>> = {
  nao_encontrado: 'Esse lançamento já não está no aparelho.',
  de_outra_pessoa: 'Só quem fez o lançamento pode descartar.',
  so_o_que_foi_recusado: 'Só dá para descartar um lançamento recusado.',
};

type PropsDoAviso = { readonly sobeSozinho: boolean };

function AvisoDeEnvio({ sobeSozinho }: PropsDoAviso) {
  const { online, envio, sincronizar } = useFazendaNoCampo();
  const enviando = envio.tipo === 'enviando';
  if (!online)
    return (
      <p role="status" className={AVISO_OFFLINE}>
        <WifiOff aria-hidden="true" size={20} className="shrink-0" />
        {sobeSozinho ? 'Tudo guardado. Enviamos sozinhos quando o sinal voltar.' : 'Tudo guardado neste aparelho.'}
      </p>
    );
  return (
    <>
      {envio.tipo === 'falhou' ? (
        <p className="flex items-start gap-2 text-base leading-5 text-status-danger">
          <CircleX aria-hidden="true" size={20} className="shrink-0" />O envio falhou. Tenta de novo sozinho; você pode
          tentar agora.
        </p>
      ) : null}
      <button
        type="button"
        aria-disabled={enviando}
        aria-busy={enviando}
        onClick={() => {
          if (!enviando) void sincronizar();
        }}
        className={BOTAO_ENVIAR}
      >
        {enviando ? (
          <LoaderCircle aria-hidden="true" size={24} className="motion-safe:animate-spin" />
        ) : (
          <CloudUpload aria-hidden="true" size={24} />
        )}
        {enviando ? 'Enviando…' : 'Enviar agora'}
      </button>
    </>
  );
}

function useDescarte(aoTentarDeNovo: TentativaDeEnvio['tentar']) {
  const { perfil, fazendaId } = useFazendaNoCampo();
  const { descartarDoCampo } = useCasosDoCampo();
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const descartando = useRef(false);
  const [anuncio, setAnuncio] = useState({ numero: 0, texto: '', falhou: false });
  const gatilho = useRef<HTMLElement | null>(null);
  const comando = (id: string) => ({ fazendaId, id, autorId: perfil.usuarioId });
  return {
    confirmar,
    anuncio,
    gatilho,
    acoes: ({ lancamento }: ItemDaFila): AcoesDoCartao => ({
      corrigirPara: podeCorrigir(lancamento.tipo) ? `/campo/${fazendaId}/pendencias/${lancamento.id}/corrigir` : null,
      aoTentarDeNovo: () => {
        aoTentarDeNovo(lancamento.id);
      },
      aoDescartar: ({ currentTarget }) => {
        gatilho.current = currentTarget;
        setConfirmar(lancamento.id);
      },
    }),
    cancelar: () => {
      if (!descartando.current) setConfirmar(null);
    },
    descartar: async (id: string) => {
      if (descartando.current) return;
      descartando.current = true;
      const erro = await descartarDoCampo(comando(id)).then(
        (resultado) => (resultado.ok ? null : ERRO_AO_DESCARTAR[resultado.erro.codigo]),
        () => 'Não deu para descartar. Tente de novo.',
      );
      if (erro === null) gatilho.current = null;
      setAnuncio(({ numero }) => ({
        numero: numero + 1,
        texto: erro ?? 'Lançamento descartado',
        falhou: erro !== null,
      }));
      descartando.current = false;
      setConfirmar(null);
    },
  };
}

function ExportarNoRodape() {
  const { campo, fazendaId } = useFazendaNoCampo();
  const { agora } = useCasosDoCampo();
  return (
    <button
      type="button"
      onClick={() => {
        baixarPendencias({ fazendaId, fila: campo.fila, agora: agora() });
      }}
      className={cn('flex min-h-12 items-center justify-center gap-2 text-base font-semibold text-primary', FOCO)}
    >
      <Download aria-hidden="true" size={20} />
      Exportar pendências (arquivo)
    </button>
  );
}

const BOTAO_DA_CONFIRMACAO = cn('min-h-14 flex-1 px-4 text-base font-semibold', FOCO);

function SegundaDistribuicao({ tentativa }: { readonly tentativa: TentativaDeEnvio }) {
  const { campo } = useFazendaNoCampo();
  const { aConfirmar, falhou, confirmar, cancelar } = tentativa;
  const item = campo.fila.find(({ lancamento }) => lancamento.id === aConfirmar);
  if (falhou)
    return (
      <p role="alert" className="text-base leading-5 text-status-danger">
        Não deu para tentar de novo. Toque outra vez.
      </p>
    );
  if (item === undefined) return null;
  const { titulo, detalhe } = descricaoDoLancamento(campo.foto, item.lancamento);
  const rodape = (
    <>
      <button
        type="button"
        onClick={cancelar}
        className={cn(BOTAO_DA_CONFIRMACAO, 'border-2 border-foreground bg-card')}
      >
        Cancelar
      </button>
      <button
        type="button"
        onClick={() => {
          confirmar(item.lancamento.id);
        }}
        className={cn(BOTAO_DA_CONFIRMACAO, 'bg-primary text-primary-foreground active:bg-success')}
      >
        Enviar esta também
      </button>
    </>
  );
  return (
    <div className="[&_header_button]:size-12">
      <Gaveta forma="modal" titulo="Este cocho já tem distribuição neste dia" aoFechar={cancelar} rodape={rodape}>
        <p className="text-base leading-5.5 font-semibold">{`${titulo} · ${detalhe}`}</p>
        <p className="text-base leading-5.5">
          Já há outro lançamento para o mesmo cocho e o mesmo dia. Se enviar este também, os sacos dos dois somam.
        </p>
      </Gaveta>
    </div>
  );
}

export function TelaPendencias() {
  const { campo, perfil } = useFazendaNoCampo();
  const tentativa = useTentarDeNovo();
  const descarte = useDescarte(tentativa.tentar);
  const meus = campo.fila.filter(({ autorId, situacao }) => autorId === perfil.usuarioId && situacao !== 'aceito');
  const aDescartar = meus.find(({ lancamento }) => lancamento.id === descarte.confirmar);
  const deOutros = filaDeOutrasPessoas(campo.fila, perfil.usuarioId);
  const fotos = useFotosDoCampo();
  const { onFocus, onBlur } = useFocoNoTitulo();
  const naFila = campo.fila.filter(({ situacao }) => situacao === 'aguardando_envio');
  const sobeSozinho = naFila.some((item) => item.autorId === perfil.usuarioId || !esperaOutraConta(item));
  const temNoAparelho = meus.length > 0 || naFila.length > 0;
  return (
    <TelaDoCampo titulo="Pendências de envio" subtitulo="Na ordem em que vão subir">
      <div className="flex flex-col gap-4" onFocus={onFocus} onBlur={onBlur}>
        {temNoAparelho ? <AvisoDeEnvio sobeSozinho={sobeSozinho} /> : null}
        <p
          role="status"
          aria-live="polite"
          className={descarte.anuncio.falhou ? 'text-base text-status-danger' : 'sr-only'}
        >
          <span key={descarte.anuncio.numero}>{descarte.anuncio.texto}</span>
        </p>
        {meus.length === 0 ? (
          <EstadoDoCampo icone={Inbox} titulo={deOutros.length === 0 ? 'Nada para enviar' : 'Nada seu para enviar'}>
            Os lançamentos que você fizer aparecem aqui até o servidor confirmar.
          </EstadoDoCampo>
        ) : (
          <ul aria-label="Lançamentos deste aparelho" className="flex flex-col gap-3">
            {meus.map((item) => (
              <CartaoDaPendencia key={item.lancamento.id} item={item} acoes={descarte.acoes(item)} />
            ))}
          </ul>
        )}
        {meus.length === 0 ? null : <ExportarNoRodape />}
        <FotosNasPendencias fotos={fotos} />
        <FilaDeOutrasPessoas pessoas={deOutros} />
        <SegundaDistribuicao tentativa={tentativa} />
        {aDescartar === undefined ? null : (
          <DialogoDeDescarte
            item={aDescartar}
            fotos={fotos.filter(({ item }) => item?.lancamento.id === aDescartar.lancamento.id).length}
            gatilho={descarte.gatilho}
            aoCancelar={descarte.cancelar}
            aoDescartar={() => void descarte.descartar(aDescartar.lancamento.id)}
          />
        )}
      </div>
    </TelaDoCampo>
  );
}
