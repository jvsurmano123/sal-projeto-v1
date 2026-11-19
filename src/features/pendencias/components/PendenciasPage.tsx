import React, { useEffect, useMemo, useState } from 'react';
import { CloudUpload, Download, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  AVISO_OUTBOX,
  adotarItensSemDono,
  contarItensSemDono,
  descartar,
  tentarDeNovo,
  type ItemOutboxVisivel,
} from '@/lib/outbox';
import { usePendencias } from '@/hooks/usePendencias';
import { baixarPendencias } from '../lib/exportar';
import {
  dependentesDe,
  estadoDoItem,
  formatarDataHora,
  podeCorrigir,
  type TomEstado,
} from '../lib/estadoItem';
import { textoAguardando, textoComProblema, textoLancamentos } from '../lib/textos';
import { CorrigirPendenciaDialog } from './CorrigirPendenciaDialog';

const CLASSE_TOM: Record<TomEstado, string> = {
  neutro: 'border-border bg-secondary text-foreground',
  aviso: 'border-border bg-muted text-muted-foreground',
  problema: 'border-destructive/40 bg-destructive/10 text-destructive',
};

function mensagemDeErro(e: unknown, padrao: string): string {
  return e instanceof Error && e.message ? e.message : padrao;
}

/** Relógio que avança a cada 30 s (para "tentando de novo em X"). */
function useAgora(): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return agora;
}

/**
 * Tela única de pendências da outbox: tudo o que foi lançado no aparelho e
 * ainda não chegou ao servidor, em ordem de envio.
 */
export const PendenciasPage: React.FC = () => {
  const { resumo, lista, carregando, erro, recarregar } = usePendencias({ comLista: true });
  const agora = useAgora();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const [paraDescartar, setParaDescartar] = useState<ItemOutboxVisivel | null>(null);
  const [paraCorrigir, setParaCorrigir] = useState<ItemOutboxVisivel | null>(null);

  const [semDono, setSemDono] = useState(0);
  const [adotando, setAdotando] = useState(false);

  // Lançamentos antigos sem dono não aparecem na lista nem sobem sozinhos (#15).
  useEffect(() => {
    let vivo = true;
    contarItensSemDono()
      .then((n) => vivo && setSemDono(n))
      .catch(() => vivo && setSemDono(0));
    return () => {
      vivo = false;
    };
  }, [resumo]);

  const aoAdotar = async () => {
    setAdotando(true);
    try {
      const n = await adotarItensSemDono();
      toast.success(n === 1 ? '1 lançamento antigo entrou na sua fila.' : `${n} lançamentos antigos entraram na sua fila.`);
      setSemDono(0);
    } catch (e) {
      toast.error(mensagemDeErro(e, 'Não foi possível assumir os lançamentos antigos.'));
    } finally {
      setAdotando(false);
      void recarregar();
    }
  };

  const itens = useMemo(() => lista ?? [], [lista]);
  const porId = useMemo(() => new Map(itens.map((i) => [i.id, i])), [itens]);
  const dependentesDoDescarte = useMemo(
    () => (paraDescartar ? dependentesDe(paraDescartar.id, itens) : []),
    [paraDescartar, itens],
  );

  const aoTentarDeNovo = async (item: ItemOutboxVisivel) => {
    setOcupado(item.id);
    try {
      await tentarDeNovo(item.id);
      toast.info(
        navigator.onLine
          ? 'O lançamento voltou para a fila de envio.'
          : 'Sem internet. O lançamento voltou para a fila e será enviado quando houver sinal.',
      );
    } catch (e) {
      toast.error(mensagemDeErro(e, 'Não foi possível tentar de novo agora.'));
    } finally {
      setOcupado(null);
      void recarregar();
    }
  };

  const confirmarDescarte = async () => {
    const item = paraDescartar;
    if (!item) return;
    setOcupado(item.id);
    try {
      const { descartados } = await descartar(item.id);
      toast.info(
        descartados.length === 1
          ? 'Lançamento descartado.'
          : `${descartados.length} lançamentos descartados.`,
      );
      setParaDescartar(null);
    } catch (e) {
      toast.error(mensagemDeErro(e, 'Não foi possível descartar.'));
    } finally {
      setOcupado(null);
      void recarregar();
    }
  };

  const aoExportar = async () => {
    setExportando(true);
    try {
      const nome = await baixarPendencias();
      toast.success(`Arquivo ${nome} gerado.`);
    } catch (e) {
      toast.error(mensagemDeErro(e, 'Não foi possível exportar as pendências.'));
    } finally {
      setExportando(false);
    }
  };

  const vazio = !carregando && itens.length === 0;
  const totalDescarte = 1 + dependentesDoDescarte.length;

  return (
    <div className="mx-auto w-full max-w-3xl font-body">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[2rem] font-bold leading-tight text-foreground max-md:text-2xl">
            Pendências
          </h1>
          <p className="mt-1 text-base text-muted-foreground">
            Lançamentos feitos neste aparelho que ainda não chegaram ao servidor, na ordem em que
            serão enviados.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 gap-2"
          onClick={aoExportar}
          disabled={exportando || itens.length === 0}
        >
          <Download size={16} aria-hidden="true" />
          {exportando ? 'Exportando…' : 'Exportar pendências'}
        </Button>
      </header>

      <p role="status" aria-live="polite" className="mb-4 text-sm text-muted-foreground">
        {carregando
          ? 'Carregando pendências…'
          : resumo.total > 0
            ? `${textoAguardando(resumo.aguardando)} · ${textoComProblema(resumo.comProblema)}`
            : ''}
      </p>

      {resumo.aguardando >= AVISO_OUTBOX && (
        <p role="alert" className="mb-4 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive">
          Há {resumo.aguardando} lançamentos acumulados. Conecte o aparelho à internet para enviar
          antes de lançar muito mais.
        </p>
      )}

      {semDono > 0 && (
        <section aria-label="Lançamentos antigos sem dono" className="mb-4 border border-border bg-muted px-4 py-3 text-sm text-foreground">
          <p className="font-semibold">
            {semDono === 1 ? 'Há 1 lançamento antigo sem dono neste aparelho.' : `Há ${semDono} lançamentos antigos sem dono neste aparelho.`}
          </p>
          <p className="mt-1 text-muted-foreground">
            Eles foram feitos numa versão anterior e não sobem sozinhos, para não irem na conta de outra pessoa.
            Se foram lançados por você, assuma-os para enviar.
          </p>
          <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={aoAdotar} disabled={adotando}>
            {adotando ? 'Assumindo…' : 'Assumir como meus'}
          </Button>
        </section>
      )}

      {erro && (
        <p role="alert" className="mb-4 border border-destructive/40 px-4 py-3 text-sm text-destructive">
          Não foi possível ler as pendências deste aparelho: {erro.message}
        </p>
      )}

      {vazio && !erro ? (
        <section className="flex flex-col items-center gap-3 border border-border bg-card px-6 py-12 text-center">
          <CloudUpload size={48} aria-hidden="true" className="text-border" />
          <h2 className="font-display text-xl font-bold text-foreground">Nada aguardando envio</h2>
          <p className="max-w-sm text-base text-muted-foreground">
            Todos os lançamentos deste aparelho já chegaram ao servidor.
          </p>
        </section>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Lançamentos não enviados">
          {itens.map((item) => {
            const estado = estadoDoItem(item, agora, porId);
            const comProblema = item.estado === 'falhou';
            // Condição única (#53 + #55): com problema ou já tentou (teto de retry) mostra "Tentar de novo";
            // o item bloqueado editável também pode ser corrigido (a correção recalcula as dependências).
            const mostrarRetentar = comProblema || item.tentativas > 0;
            const mostrarCorrigir =
              mostrarRetentar || Boolean(item.bloqueadoPor && item.editavel !== false && podeCorrigir(item));
            const desabilitado = ocupado === item.id || item.estado === 'enviando';
            return (
              <li
                key={item.id}
                className={`flex flex-col gap-2 border bg-card p-4 ${comProblema ? 'border-destructive/40' : 'border-border'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-foreground">{item.rotulo}</p>
                    {item.descricao && (
                      <p className="text-sm text-muted-foreground">{item.descricao}</p>
                    )}
                  </div>
                  <time
                    dateTime={new Date(item.criadoEm).toISOString()}
                    className="shrink-0 text-xs text-muted-foreground"
                  >
                    Lançado em {formatarDataHora(item.criadoEm)}
                  </time>
                </div>

                <div className="flex flex-col gap-1">
                  <span
                    className={`w-fit rounded-[3px] border px-2 py-0.5 text-xs font-medium ${CLASSE_TOM[estado.tom]}`}
                  >
                    {estado.rotulo}
                  </span>
                  {estado.detalhe && (
                    <p className={`text-sm ${estado.tom === 'problema' ? 'text-destructive' : 'text-muted-foreground'}`}>
                      {estado.detalhe}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {mostrarRetentar && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 gap-1.5"
                      disabled={desabilitado}
                      onClick={() => aoTentarDeNovo(item)}
                      aria-label={`Tentar de novo: ${item.rotulo}`}
                    >
                      <RotateCcw size={16} aria-hidden="true" />
                      Tentar de novo
                    </Button>
                  )}
                  {mostrarCorrigir && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 gap-1.5"
                      disabled={desabilitado}
                      onClick={() => setParaCorrigir(item)}
                      aria-label={`Corrigir: ${item.rotulo}`}
                    >
                      <Pencil size={16} aria-hidden="true" />
                      Corrigir
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={desabilitado}
                    onClick={() => setParaDescartar(item)}
                    aria-label={`Descartar: ${item.rotulo}`}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    Descartar
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <AlertDialog
        open={paraDescartar !== null}
        onOpenChange={(aberto) => { if (!aberto && !ocupado) setParaDescartar(null); }}
      >
        <AlertDialogContent className="rounded-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-bold">
              Descartar {totalDescarte === 1 ? 'este lançamento' : textoLancamentos(totalDescarte)}?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                {paraDescartar && (
                  <p className="font-medium text-foreground">
                    {paraDescartar.rotulo}
                    {paraDescartar.descricao ? ` · ${paraDescartar.descricao}` : ''}
                  </p>
                )}
                {dependentesDoDescarte.length > 0 && (
                  <p>
                    {dependentesDoDescarte.length === 1
                      ? 'Também será descartado 1 lançamento que depende deste.'
                      : `Também serão descartados ${dependentesDoDescarte.length} lançamentos que dependem deste.`}
                  </p>
                )}
                <p className="font-semibold text-destructive">
                  {totalDescarte === 1 ? 'Ele não será enviado' : 'Eles não serão enviados'} ao
                  servidor e não tem como desfazer.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" disabled={ocupado !== null}>
              Manter
            </AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={ocupado !== null}
              onClick={(e) => { e.preventDefault(); void confirmarDescarte(); }}
            >
              {totalDescarte === 1 ? 'Descartar' : `Descartar ${textoLancamentos(totalDescarte)}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CorrigirPendenciaDialog
        item={paraCorrigir}
        onFechar={() => setParaCorrigir(null)}
        onCorrigido={() => {
          setParaCorrigir(null);
          toast.success('Correção salva. O lançamento voltou para a fila de envio.');
          void recarregar();
        }}
      />
    </div>
  );
};

export default PendenciasPage;
