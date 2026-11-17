/**
 * Versão compacta de "Pronto para o campo" para a home: status, idade dos
 * dados e o link para a tela completa (`/pronto-para-o-campo`).
 */
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { textoIdadeDados } from '@/lib/idadeDados';
import { useEscopo, useMetaPacote } from '@/hooks/useBancoLocal';
import { avaliarStatusDoCampo, useAgora, useAppInstalado } from '@/features/field/lib/statusDoAparelho';
import type { Profile } from '@/types';

const ROTA_PRONTO_PARA_CAMPO = '/pronto-para-o-campo';

export function CardProntoParaCampo({ profile }: { profile: Pick<Profile, 'id' | 'farm_id'> | null }) {
  const escopo = useEscopo(profile);
  const { meta, carregando } = useMetaPacote(escopo);
  const instalado = useAppInstalado();
  const agora = useAgora();

  if (!escopo || carregando) return null;

  const status = avaliarStatusDoCampo({ meta, instalado, agora });
  const Icone = status.pronto ? CheckCircle2 : AlertTriangle;

  return (
    <section
      aria-labelledby="card-pronto-campo"
      className={cn(
        'flex flex-col gap-3 border bg-card p-4 font-body text-card-foreground',
        status.pronto ? 'border-signal' : 'border-destructive',
      )}
    >
      <div className="flex items-start gap-3">
        <Icone
          className={cn('mt-0.5 size-6 shrink-0', status.pronto ? 'text-signal' : 'text-destructive')}
          aria-hidden="true"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id="card-pronto-campo"
            className={cn(
              'font-display text-xl font-bold leading-snug',
              status.pronto ? 'text-signal' : 'text-destructive',
            )}
          >
            {status.pronto ? 'Pronto para o campo' : 'Ainda não está pronto'}
          </h2>
          <p className="text-sm text-muted-foreground">
            {meta ? textoIdadeDados(meta.ultimoPacoteEm, agora) : 'Este aparelho ainda não tem dados do campo'}
          </p>
          {!status.pronto && status.falta.length > 0 && (
            <p className="text-sm text-foreground">
              {status.falta.length === 1 ? 'Falta 1 item.' : `Faltam ${status.falta.length} itens.`}
            </p>
          )}
        </div>
      </div>
      <Link
        to={ROTA_PRONTO_PARA_CAMPO}
        className="inline-flex min-h-12 items-center justify-between gap-2 border border-border px-4 text-base font-medium text-foreground transition-colors duration-200 hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        Ver detalhes
        <ChevronRight className="size-5" aria-hidden="true" />
      </Link>
    </section>
  );
}

export default CardProntoParaCampo;
