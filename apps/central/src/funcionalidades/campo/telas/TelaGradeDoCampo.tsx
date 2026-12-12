import { ApoioDaTela } from '../../casca/componentes/ApoioDaTela.tsx';
import seloDaMaxima from '../componentes/selo-maxima.png';
import { rotaDoCampo, type ModuloDoCampo } from '@central/dominio';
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
import { PERFIL_POR_EXTENSO } from '../componentes/formatos.ts';
import { TelaDoCampo } from '../componentes/TelaDoCampo.tsx';
import { TileDoCampo, type PropsTileDoCampo } from '../componentes/TileDoCampo.tsx';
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

function emLinhas<T>(itens: ReadonlyArray<T>, porLinha: number): ReadonlyArray<ReadonlyArray<T>> {
  return Array.from({ length: Math.ceil(itens.length / porLinha) }, (_, linha) =>
    itens.slice(linha * porLinha, (linha + 1) * porLinha),
  );
}

function CabecalhoDaGrade() {
  const { nomeDaFazenda, campo, retiroId, perfil, fazendaId } = useFazendaNoCampo();
  const retiro = campo.foto.retiros.find(({ id }) => id === retiroId)?.nome;
  const vinculo = perfil.usuario.vinculos.find((item) => item.fazendaId === fazendaId);
  const papel = vinculo?.papel === 'usuario_fazenda' ? PERFIL_POR_EXTENSO[vinculo.perfil] : vinculo?.papel;
  return (
    <header className="flex h-15 shrink-0 items-center gap-2.5 border-b-2 border-foreground bg-card pr-2 pl-3">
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
      className="flex items-center gap-3.5 border-t border-border bg-card px-4 pt-3 pb-4 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground"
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

export function TelaGradeDoCampo() {
  const { modulos, fazendaId, campo, retiroId } = useFazendaNoCampo();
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
  const tiles: ReadonlyArray<PropsTileDoCampo & { readonly chave: string }> = [
    ...modulos.map((modulo) => ({
      chave: modulo,
      ...MODULOS[modulo],
      para: `${base}/${modulo}`,
      ...(modulo === 'distribuicao' ? { contador: { quantidade: cochosAFazer, atrasado: false } } : {}),
      ...(modulo === 'acoes' ? { contador: { quantidade: acoesAtrasadas, atrasado: true } } : {}),
    })),
    { chave: 'sincronizar', rotulo: 'Sincronizar', icone: RefreshCw, para: `${base}/pendencias` },
    {
      chave: 'como-fazer',
      rotulo: 'Como fazer',
      icone: BookOpen,
      para: `${base}/como-fazer`,
      legenda: 'fotos e vídeos',
    },
  ];
  return (
    <TelaDoCampo cabecalho={<CabecalhoDaGrade />} rodape={<BotaoDeVozDaGrade para={`${base}/voz`} />}>
      <h2 className="font-body text-base leading-5.5 font-semibold">O que vai lançar?</h2>
      <nav aria-label="Módulos do campo" className="flex flex-col gap-2">
        {emLinhas(tiles, 3).map((linha) => (
          <div key={linha.map(({ chave }) => chave).join('-')} className="flex gap-2">
            {linha.map(({ chave, ...tile }) => (
              <TileDoCampo key={chave} {...tile} />
            ))}
            {Array.from({ length: 3 - linha.length }, (_, vazio) => (
              <span key={`vazio-${String(vazio)}`} aria-hidden="true" className="flex-1 basis-0" />
            ))}
          </div>
        ))}
      </nav>
    </TelaDoCampo>
  );
}
