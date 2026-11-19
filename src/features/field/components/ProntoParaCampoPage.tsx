/**
 * Tela "Pronto para o campo": o peão (ou o dono, olhando o celular do peão)
 * confere, ANTES de sair para dias sem sinal, se o aparelho tem os dados do
 * campo, se o app está instalado e se o navegador não vai apagar nada.
 *
 * Os dados mostrados vêm do banco local (Dexie); o botão "Preparar para o
 * campo" baixa o pacote de campo de novo (`usePacoteDeCampo`).
 */
import { metaSemConteudo } from '@/lib/bancoLocal';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  DownloadCloud,
  HardDrive,
  Loader2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { EstadoOfflineDoApp } from '@/components/EstadoOfflineDoApp';
import { contarPendencias } from '@/lib/bancoLocal';
import { textoIdadeDados } from '@/lib/idadeDados';
import { useEscopo, useMetaPacote } from '@/hooks/useBancoLocal';
import { usePacoteDeCampo } from '@/hooks/usePacoteDeCampo';
import {
  avaliarStatusDoCampo,
  formatarMb,
  lerEstimativa,
  lerPersistencia,
  mensagemDeFalha,
  montarContagens,
  MENSAGEM_COM_PENDENCIAS,
  MENSAGEM_SUCESSO,
  pedirPersistencia,
  useAgora,
  useAppInstalado,
  type EstimativaDeEspaco,
} from '@/features/field/lib/statusDoAparelho';
import type { Profile } from '@/types';

interface ProntoParaCampoPageProps {
  profile: Pick<Profile, 'id' | 'farm_id'> & Partial<Pick<Profile, 'role'>> | null;
}

/** Resultado do último clique em "Preparar para o campo", para a região `aria-live`. */
type Aviso = { tipo: 'sucesso' | 'falha' | 'pendencia'; texto: string; semEspaco?: boolean } | null;

function TituloSecao({ icone: Icone, children }: { icone: typeof Database; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 font-display text-xl font-bold leading-snug text-foreground">
      <Icone className="size-5 text-muted-foreground" aria-hidden="true" />
      {children}
    </h2>
  );
}

/** Persistência e espaço; relê depois de pedir proteção. */
function useArmazenamento() {
  const [persistido, setPersistido] = useState<boolean | null | undefined>(undefined);
  const [estimativa, setEstimativa] = useState<EstimativaDeEspaco | null | undefined>(undefined);

  const reler = useCallback(async () => {
    const [p, e] = await Promise.all([lerPersistencia(), lerEstimativa()]);
    setPersistido(p);
    setEstimativa(e);
  }, []);

  useEffect(() => {
    let ativo = true;
    Promise.all([lerPersistencia(), lerEstimativa()]).then(([p, e]) => {
      if (!ativo) return;
      setPersistido(p);
      setEstimativa(e);
    });
    return () => {
      ativo = false;
    };
  }, []);

  return { persistido, estimativa, reler };
}

export function ProntoParaCampoPage({ profile }: ProntoParaCampoPageProps) {
  const escopo = useEscopo(profile);
  const { meta, carregando: carregandoMeta } = useMetaPacote(escopo);
  const { atualizar, atualizando } = usePacoteDeCampo(profile);
  const instalado = useAppInstalado();
  const agora = useAgora();
  const { persistido, estimativa, reler } = useArmazenamento();
  const [protegendo, setProtegendo] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);

  const pendencias = useLiveQuery(
    async () => (escopo ? contarPendencias(escopo) : null),
    [escopo, meta?.ultimoPacoteEm],
  );

  const status = avaliarStatusDoCampo({ meta, instalado, agora, papel: profile?.role });
  const contagens = montarContagens(meta?.contagens);

  const preparar = async () => {
    setAviso(null);
    // Pede a proteção já no toque (alguns navegadores só aceitam com gesto do
    // usuário); o resultado é relido depois que o download termina.
    const protecao = pedirPersistencia();
    const resultado = await atualizar({ forcar: true });
    await protecao;
    if (resultado.ok) {
      // O download pode ter dado certo e o pacote ainda estar incompleto
      // (sem lotes, pastos, insumos...): não comemora se faltar algo.
      const depois = avaliarStatusDoCampo({
        meta: resultado.meta,
        instalado,
        papel: profile?.role,
      });
      const faltaDados = depois.motivos.filter((m) => m !== 'app-nao-instalado');
      if (faltaDados.length > 0) {
        toast.warning(MENSAGEM_COM_PENDENCIAS);
        setAviso({ tipo: 'pendencia', texto: MENSAGEM_COM_PENDENCIAS });
      } else {
        toast.success(MENSAGEM_SUCESSO);
        setAviso({ tipo: 'sucesso', texto: MENSAGEM_SUCESSO });
      }
    } else {
      setAviso({
        tipo: 'falha',
        texto: mensagemDeFalha(resultado.motivo),
        semEspaco: resultado.motivo === 'sem-espaco',
      });
    }
    await reler();
  };

  const proteger = async () => {
    setProtegendo(true);
    try {
      const ok = await pedirPersistencia();
      if (ok === false) toast.error('O navegador não deixou proteger os dados agora. Instale o app e tente de novo.');
      await reler();
    } finally {
      setProtegendo(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 font-body text-foreground">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold leading-tight">Antes de sair para o campo</h1>
        <p className="text-base text-muted-foreground">
          Confira se este aparelho tem tudo para trabalhar dias sem sinal.
        </p>
      </header>

      {/* 1. Status geral */}
      {!carregandoMeta && (
        <section
          aria-labelledby="status-campo"
          className={cn('border bg-card p-6', status.pronto ? 'border-signal' : 'border-destructive')}
        >
          <div className="flex items-start gap-3">
            {status.pronto ? (
              <CheckCircle2 className="mt-0.5 size-7 shrink-0 text-signal" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 size-7 shrink-0 text-destructive" aria-hidden="true" />
            )}
            <div className="flex flex-col gap-2">
              <h2
                id="status-campo"
                className={cn('font-display text-2xl font-bold leading-snug', status.pronto ? 'text-signal' : 'text-destructive')}
              >
                {status.pronto ? 'Pronto para o campo' : 'Ainda não está pronto'}
              </h2>
              {status.pronto ? (
                <p className="text-base text-muted-foreground">Pode sair: os dados estão no aparelho.</p>
              ) : (
                <>
                  <p className="text-base text-foreground">O que falta:</p>
                  <ul className="flex list-disc flex-col gap-1 pl-5 text-base text-foreground">
                    {status.falta.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 7. Ação principal */}
      <section className="flex flex-col gap-3">
        <Button
          type="button"
          onClick={preparar}
          disabled={atualizando || !profile}
          aria-busy={atualizando}
          className="h-14 w-full px-6 text-lg font-medium tracking-tight"
        >
          {atualizando ? (
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          ) : (
            <DownloadCloud className="size-5" aria-hidden="true" />
          )}
          Preparar para o campo
        </Button>
        <p
          role="status"
          aria-live="polite"
          className={cn(
            'min-h-6 text-sm',
            atualizando && 'text-muted-foreground',
            !atualizando && aviso?.tipo === 'sucesso' && 'text-signal',
            !atualizando && aviso?.tipo === 'falha' && 'text-destructive',
            !atualizando && aviso?.tipo === 'pendencia' && 'text-foreground',
          )}
        >
          {atualizando ? 'Baixando dados do campo…' : (aviso?.texto ?? '')}
        </p>
        {!atualizando && aviso?.semEspaco && (
          <p className="text-sm text-foreground">
            O que fazer: confira os envios pendentes abaixo e envie com sinal; apague fotos, vídeos e apps
            sem uso do celular e toque em "Preparar para o campo" de novo.
          </p>
        )}
      </section>

      {/* 2 e 3. Último pacote e contagens */}
      <Card className="gap-4">
        <CardHeader>
          <TituloSecao icone={Database}>Dados no aparelho</TituloSecao>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {carregandoMeta ? (
            <p className="text-sm text-muted-foreground">Lendo dados do aparelho…</p>
          ) : !meta || (metaSemConteudo(meta) && !atualizando) ? (
            <p className="text-base text-destructive">Este aparelho ainda não tem dados do campo</p>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Último pacote</p>
                <p className="text-base font-medium">{new Date(meta.ultimoPacoteEm).toLocaleString('pt-BR')}</p>
                <p
                  className={cn(
                    'flex items-center gap-1.5 text-sm',
                    status.pacoteFresco ? 'text-muted-foreground' : 'text-destructive',
                  )}
                >
                  <Clock className="size-4" aria-hidden="true" />
                  {textoIdadeDados(meta.ultimoPacoteEm, agora)}
                </p>
              </div>
              <dl className="grid grid-cols-1 border-t border-border sm:grid-cols-2 sm:gap-x-6">
                {contagens.map((c) => (
                  <div key={c.tabela} className="flex items-baseline justify-between gap-4 border-b border-border py-2">
                    <dt className="text-sm text-muted-foreground">{c.rotulo}</dt>
                    <dd className="text-base font-medium tabular-nums" data-testid={`contagem-${c.tabela}`}>
                      {c.quantidade === null ? 'faltando' : c.quantidade.toLocaleString('pt-BR')}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </CardContent>
      </Card>

      {/* 6. Pendências de envio */}
      <Card className="gap-4">
        <CardHeader>
          <TituloSecao icone={Clock}>Envios pendentes</TituloSecao>
        </CardHeader>
        <CardContent className="flex flex-col gap-1">
          {pendencias === undefined || pendencias === null ? (
            <p className="text-sm text-muted-foreground">Contando registros…</p>
          ) : (
            <>
              <p className="text-base">
                <span className="font-medium tabular-nums">{pendencias.aguardando}</span>{' '}
                {pendencias.aguardando === 1 ? 'registro aguardando envio' : 'registros aguardando envio'}
              </p>
              <p className={cn('text-base', pendencias.comProblema > 0 ? 'text-destructive' : 'text-muted-foreground')}>
                <span className="font-medium tabular-nums">{pendencias.comProblema}</span> com problema
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Shell offline (service worker) */}
      <Card className="gap-4">
        <CardHeader>
          <TituloSecao icone={ShieldCheck}>App offline</TituloSecao>
        </CardHeader>
        <CardContent>
          <EstadoOfflineDoApp />
        </CardContent>
      </Card>

      {/* 4. App instalado */}
      <Card className="gap-4">
        <CardHeader>
          <TituloSecao icone={Smartphone}>App no celular</TituloSecao>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {instalado ? (
            <p className="flex items-center gap-2 text-base text-signal">
              <CheckCircle2 className="size-5" aria-hidden="true" />
              App instalado
            </p>
          ) : (
            <>
              <p className="flex items-center gap-2 text-base text-destructive">
                <AlertTriangle className="size-5" aria-hidden="true" />
                App não instalado
              </p>
              <p className="text-sm text-muted-foreground">
                No Chrome, toque em ⋮ e depois em 'Instalar app'. No iPhone, toque em Compartilhar e depois em
                'Adicionar à Tela de Início'.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* 5. Armazenamento persistente */}
      <Card className="gap-4">
        <CardHeader>
          <TituloSecao icone={HardDrive}>Proteção dos dados</TituloSecao>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {persistido === undefined ? (
            <p className="text-sm text-muted-foreground">Verificando…</p>
          ) : persistido === null ? (
            <p className="text-base text-muted-foreground">Este navegador não informa se os dados estão protegidos.</p>
          ) : persistido ? (
            <p className="flex items-center gap-2 text-base text-signal">
              <ShieldCheck className="size-5" aria-hidden="true" />
              Dados protegidos no aparelho
            </p>
          ) : (
            <p className="flex items-center gap-2 text-base text-destructive">
              <AlertTriangle className="size-5" aria-hidden="true" />
              Dados não protegidos: o celular pode apagar se faltar espaço
            </p>
          )}

          {estimativa ? (
            <p className="text-sm text-muted-foreground">
              Usando {formatarMb(estimativa.usoMb)} de {formatarMb(estimativa.cotaMb)} disponíveis
            </p>
          ) : estimativa === null ? (
            <p className="text-sm text-muted-foreground">Espaço usado: não informado por este navegador.</p>
          ) : null}

          {persistido === false && (
            <Button
              type="button"
              variant="outline"
              onClick={proteger}
              disabled={protegendo}
              className="h-12 w-full border-border text-base"
            >
              {protegendo ? (
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="size-5" aria-hidden="true" />
              )}
              Proteger dados no aparelho
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default ProntoParaCampoPage;
