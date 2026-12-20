import { ApoioDaTela } from '../../casca/componentes/ApoioDaTela.tsx';
import seloDaMaxima from '../componentes/selo-maxima.png';
import { rotaDoCampo, type ModuloDoCampo } from '@central/dominio';
import { cn } from '@central/ui';
import {
  BookOpen,
  ClipboardCheck,
  CookingPot,
  ListChecks,
  Menu,
  Mic,
  Package,
  RefreshCw,
  Sprout,
  Syringe,
  Tractor,
  Truck,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { PERFIL_POR_EXTENSO } from '../componentes/formatos.ts';
import { TelaDoCampo } from '../componentes/TelaDoCampo.tsx';
import { TileDoCampo } from '../componentes/TileDoCampo.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';

export const prancheta = 'T-500' as const;

const MODULOS: Readonly<Record<ModuloDoCampo, { readonly rotulo: string; readonly icone: LucideIcon }>> = {
  distribuicao: { rotulo: 'Distribuição', icone: Truck },
  batida: { rotulo: 'Batida', icone: CookingPot },
  estoque: { rotulo: 'Estoque', icone: Package },
  rebanho: { rotulo: 'Rebanho', icone: UsersRound },
  pasto: { rotulo: 'Pasto', icone: Sprout },
  sanitario: { rotulo: 'Sanitário', icone: Syringe },
  tratos: { rotulo: 'Tratos', icone: Tractor },
  acoes: { rotulo: 'Ações', icone: ListChecks },
  visita: { rotulo: 'Visita', icone: ClipboardCheck },
};

const ACAO_DE_APOIO =
  'flex min-h-14 w-full items-center gap-3 border-2 border-input bg-card px-4 text-base font-semibold text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary';

function CabecalhoDaGrade() {
  const { nomeDaFazenda, campo, retiroId, perfil, fazendaId } = useFazendaNoCampo();
  const retiro = campo.foto.retiros.find(({ id }) => id === retiroId)?.nome;
  const vinculo = perfil.usuario.vinculos.find((item) => item.fazendaId === fazendaId);
  const papel = vinculo?.papel === 'usuario_fazenda' ? PERFIL_POR_EXTENSO[vinculo.perfil] : vinculo?.papel;
  return (
    <header className="flex min-h-15 shrink-0 items-center gap-2.5 border-b-2 border-foreground bg-card pr-2 pl-3 pt-[env(safe-area-inset-top)]">
      <img src={seloDaMaxima} alt="Máxima Agronegócios" className="size-10 shrink-0 object-contain" />
      <div className="flex min-w-0 grow flex-col">
        <h1 className="font-body truncate text-base leading-5 font-semibold">
          {retiro === undefined ? nomeDaFazenda : `${nomeDaFazenda} · ${retiro}`}
        </h1>
        <p className="truncate text-base leading-5">{`${perfil.nome ?? perfil.email.split('@')[0] ?? ''} · ${papel ?? ''}`}</p>
      </div>
      <ApoioDaTela densidade="campo" />
      <Link
        to={`/campo/${fazendaId}/menu`}
        aria-label="Menu do campo"
        className="flex size-12 shrink-0 items-center justify-center focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground active:bg-secondary"
      >
        <Menu aria-hidden="true" size={24} strokeWidth={2} />
      </Link>
    </header>
  );
}

function BotaoDeVozDaGrade({ para }: { readonly para: string }) {
  return (
    <Link
      to={para}
      className="flex min-h-16 items-center gap-3.5 border-t-2 border-foreground bg-card px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground"
    >
      <span className="flex size-15 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Mic aria-hidden="true" size={26} strokeWidth={2} />
      </span>
      <span className="flex flex-col text-base leading-5">
        <span className="font-semibold">Lançar falando</span>
        <span>Funciona sem sinal</span>
      </span>
    </Link>
  );
}

function AcoesDeApoio({
  base,
  naFila,
  conexao,
}: {
  readonly base: string;
  readonly naFila: number;
  readonly conexao: 'online' | 'offline';
}) {
  const comoFazer = (
    <>
      <BookOpen aria-hidden="true" size={24} strokeWidth={2} />
      <span className="flex flex-col text-left">
        <span>Como fazer</span>
        <span className="text-base font-normal">fotos e vídeos</span>
      </span>
    </>
  );
  return (
    <nav aria-label="Ações de apoio" className="flex flex-col gap-2 min-[480px]:flex-row">
      <Link to={`${base}/pendencias`} className={cn(ACAO_DE_APOIO, 'min-[480px]:flex-1')}>
        <RefreshCw aria-hidden="true" size={24} strokeWidth={2} />
        {naFila > 0 ? `Sincronizar · ${String(naFila)} na fila` : 'Sincronizar'}
      </Link>
      {conexao === 'online' ? (
        <Link to={`${base}/como-fazer`} className={cn(ACAO_DE_APOIO, 'min-[480px]:flex-1')}>
          {comoFazer}
        </Link>
      ) : (
        <span
          role="link"
          aria-disabled="true"
          className={cn(ACAO_DE_APOIO, 'border-dashed border-input bg-secondary', 'min-[480px]:flex-1')}
        >
          {comoFazer}
          <span className="ml-auto text-base">só online</span>
        </span>
      )}
    </nav>
  );
}

export function TelaGradeDoCampo() {
  const { modulos, fazendaId, campo, retiroId, perfil, online } = useFazendaNoCampo();
  const base = `/campo/${fazendaId}`;
  const cochosAFazer =
    retiroId === null
      ? 0
      : rotaDoCampo(campo.foto, retiroId, campo.hoje).filter(
          ({ lancamentoId, instrucao }) => lancamentoId === null && instrucao.tipo === 'sacos',
        ).length;
  const acoesAtrasadas = campo.foto.acoes.filter(
    ({ situacao, prazo }) => situacao === 'aberta' && prazo < campo.hoje,
  ).length;
  const naFila = campo.fila.filter(
    ({ situacao, autorId }) => situacao === 'aguardando_envio' && autorId === perfil.usuarioId,
  ).length;
  return (
    <TelaDoCampo cabecalho={<CabecalhoDaGrade />} rodape={<BotaoDeVozDaGrade para={`${base}/voz`} />}>
      <h2 className="font-body text-base leading-5.5 font-semibold">O que vai lançar?</h2>
      {modulos.length === 0 ? (
        <EstadoDoCampo icone={BookOpen} titulo="Nenhum módulo liberado para o seu perfil">
          Fale com o consultor da sua fazenda.
        </EstadoDoCampo>
      ) : (
        <nav aria-label="Módulos do campo" className="grid grid-cols-2 gap-2 min-[380px]:grid-cols-3">
          {modulos.map((modulo) => (
            <TileDoCampo
              key={modulo}
              {...MODULOS[modulo]}
              para={`${base}/${modulo}`}
              {...(modulo === 'distribuicao' ? { contador: { quantidade: cochosAFazer, atrasado: false } } : {})}
              {...(modulo === 'acoes' ? { contador: { quantidade: acoesAtrasadas, atrasado: true } } : {})}
            />
          ))}
        </nav>
      )}
      <AcoesDeApoio base={base} naFila={naFila} conexao={online ? 'online' : 'offline'} />
    </TelaDoCampo>
  );
}
