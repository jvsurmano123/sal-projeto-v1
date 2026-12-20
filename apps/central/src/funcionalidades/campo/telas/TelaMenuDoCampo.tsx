import { cn } from '@central/ui';
import {
  ArrowLeftRight,
  CircleCheck,
  CirclePlay,
  CloudUpload,
  LoaderCircle,
  LogOut,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import seloDaMaxima from '../componentes/selo-maxima.png';
import { PERFIL_POR_EXTENSO } from '../componentes/formatos.ts';
import { prontidaoDoCampo, resumoDaProntidao, resumoDasPendencias } from '../componentes/prontidao.ts';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { useAparelhoDoCampo } from '../dados/useAparelhoDoCampo.ts';
import { useTemaDoCampo, type TemaDoCampo } from '../dados/useTemaDoCampo.ts';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';
const LINHA = cn('flex min-h-16 items-center gap-3.5 border-b border-border px-4 py-2', FOCO);

function Textos({
  titulo,
  detalhe,
  tom = 'neutro',
}: {
  readonly titulo: string;
  readonly detalhe: string;
  readonly tom?: 'neutro' | 'ok' | 'atencao';
}) {
  return (
    <span className="flex grow flex-col">
      <span className="text-[17px] leading-5.5 font-semibold">{titulo}</span>
      <span
        className={cn(
          'text-base leading-4.5',
          tom === 'ok' && 'font-semibold text-status-ok',
          tom === 'atencao' && 'font-semibold text-status-warning',
        )}
      >
        {detalhe}
      </span>
    </span>
  );
}

function CabecalhoDoMenu({ voltarPara }: { readonly voltarPara: string }) {
  const { perfil, fazendaId, campo, retiroId } = useFazendaNoCampo();
  const vinculo = perfil.usuario.vinculos.find((item) => item.fazendaId === fazendaId);
  const papel = vinculo?.papel === 'usuario_fazenda' ? PERFIL_POR_EXTENSO[vinculo.perfil] : vinculo?.papel;
  const retiro = campo.foto.retiros.find(({ id }) => id === retiroId)?.nome;
  const papelPorExtenso = `${(papel ?? '').charAt(0).toUpperCase()}${(papel ?? '').slice(1)}`;
  return (
    <header className="flex shrink-0 items-center gap-3 border-b-2 border-foreground bg-card py-3 pr-2 pl-4">
      <img src={seloDaMaxima} alt="Máxima Agronegócios" className="size-12 shrink-0 object-contain" />
      <div className="flex min-w-0 grow flex-col">
        <h1 className="font-body truncate text-[17px] leading-5.5 font-semibold">
          {perfil.nome ?? perfil.email.split('@')[0]}
        </h1>
        <p className="truncate text-base leading-5">
          {retiro === undefined ? papelPorExtenso : `${papelPorExtenso} · ${retiro}`}
        </p>
      </div>
      <Link
        to={voltarPara}
        aria-label="Fechar o menu"
        className={cn('flex size-12 shrink-0 items-center justify-center', FOCO)}
      >
        <X aria-hidden="true" size={24} strokeWidth={2.5} />
      </Link>
    </header>
  );
}

function EscolhaDoRetiro({ aoEscolher }: { readonly aoEscolher: () => void }) {
  const { campo, retiros, retiroId, escolherRetiro } = useFazendaNoCampo();
  return (
    <fieldset className="flex flex-col gap-2 border-b border-border bg-secondary px-4 py-3">
      <legend className="sr-only">Retiro</legend>
      {campo.foto.retiros
        .filter(({ id }) => retiros.includes(id))
        .map(({ id, nome }) => (
          <label key={id} className="flex min-h-12 items-center gap-3 border-2 border-input bg-card px-3 text-base">
            <input
              type="radio"
              name="retiro"
              checked={retiroId === id}
              onChange={() => {
                escolherRetiro(id);
                aoEscolher();
              }}
              className="size-5"
            />
            {nome}
          </label>
        ))}
    </fieldset>
  );
}

function TrocarRetiro() {
  const { campo, retiros, retiroId } = useFazendaNoCampo();
  const [aberto, setAberto] = useState(false);
  if (retiros.length <= 1) return null;
  const atual = campo.foto.retiros.find(({ id }) => id === retiroId)?.nome ?? 'nenhum';
  return (
    <>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => {
          setAberto(!aberto);
        }}
        className={cn(LINHA, 'text-left active:bg-secondary')}
      >
        <ArrowLeftRight aria-hidden="true" size={24} />
        <Textos titulo="Trocar retiro" detalhe={`Agora: ${atual}`} />
      </button>
      {aberto ? (
        <EscolhaDoRetiro
          aoEscolher={() => {
            setAberto(false);
          }}
        />
      ) : null}
    </>
  );
}

function OpcaoDeTema({ valor, rotulo }: { readonly valor: TemaDoCampo; readonly rotulo: string }) {
  const { tema, escolherTema } = useTemaDoCampo();
  return (
    <button
      type="button"
      aria-pressed={tema === valor}
      onClick={() => {
        escolherTema(valor);
      }}
      className={cn(
        'min-h-12 min-w-12 px-2.5 text-base leading-4.5 font-semibold',
        FOCO,
        tema === valor ? 'bg-foreground text-background' : 'text-foreground',
      )}
    >
      {rotulo}
    </button>
  );
}

function Tema() {
  return (
    <div className={LINHA}>
      <Sun aria-hidden="true" size={24} />
      <Textos titulo="Tema" detalhe="Claro é o padrão no sol" />
      <div role="group" aria-label="Tema" className="flex shrink-0 border-2 border-foreground">
        <OpcaoDeTema valor="claro" rotulo="Claro" />
        <OpcaoDeTema valor="escuro" rotulo="Escuro" />
      </div>
    </div>
  );
}

function ItemDeLink({
  para,
  icone,
  children,
}: {
  readonly para: string;
  readonly icone: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Link to={para} className={cn(LINHA, 'active:bg-secondary')}>
      {icone}
      {children}
    </Link>
  );
}

function Sair({ naoEnviados }: { readonly naoEnviados: number }) {
  const { sairDoCampo } = useCasosDoCampo();
  const navegar = useNavigate();
  const [saindo, setSaindo] = useState(false);
  return (
    <section className="flex flex-col gap-2 border-t border-border bg-card p-4">
      <button
        type="button"
        disabled={saindo}
        onClick={() => {
          setSaindo(true);
          void sairDoCampo().then(() => navegar('/entrar?voltar=%2Fcampo'));
        }}
        className={cn(
          'flex h-14 items-center justify-center gap-2.5 border-2 border-destructive text-[17px] leading-5.5 font-semibold text-destructive active:bg-status-danger-soft disabled:opacity-85',
          FOCO,
        )}
      >
        {saindo ? (
          <LoaderCircle aria-hidden="true" size={20} className="motion-safe:animate-spin" />
        ) : (
          <LogOut aria-hidden="true" size={20} />
        )}
        {saindo ? 'Saindo…' : 'Sair'}
      </button>
      {naoEnviados > 0 ? (
        <p className="text-base leading-4.5">
          {`Você tem ${String(naoEnviados)} ${naoEnviados === 1 ? 'lançamento não enviado' : 'lançamentos não enviados'}. Se sair agora, eles ficam guardados neste aparelho e sobem no próximo envio feito nele, por quem entrar.`}
        </p>
      ) : null}
    </section>
  );
}

export function TelaMenuDoCampo() {
  const { fazendaId, campo, perfil, retiroId } = useFazendaNoCampo();
  const base = `/campo/${fazendaId}`;
  const { aparelho } = useAparelhoDoCampo();
  const prontidao = prontidaoDoCampo(campo, { retiroId, usuarioId: perfil.usuarioId, protegido: aparelho.protegido });
  const pronto = prontidao.faltas.length === 0;
  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <CabecalhoDoMenu voltarPara={base} />
      <nav aria-label="Menu do campo" className="flex grow flex-col bg-card">
        <ItemDeLink para={`${base}/pronto`} icone={<ShieldCheck aria-hidden="true" size={24} />}>
          <Textos titulo="Pronto para o campo" detalhe={resumoDaProntidao(prontidao)} tom={pronto ? 'ok' : 'atencao'} />
          {pronto ? <CircleCheck aria-hidden="true" size={20} className="shrink-0 text-status-ok" /> : null}
        </ItemDeLink>
        <ItemDeLink para={`${base}/pendencias`} icone={<CloudUpload aria-hidden="true" size={24} />}>
          <Textos titulo="Pendências de envio" detalhe={resumoDasPendencias(prontidao)} />
          {prontidao.problemas > 0 ? (
            <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-destructive px-2 text-base leading-4.5 font-bold text-primary-foreground tabular-nums">
              {prontidao.problemas}
            </span>
          ) : null}
        </ItemDeLink>
        <TrocarRetiro />
        <Tema />
        <ItemDeLink para={`${base}/como-fazer`} icone={<CirclePlay aria-hidden="true" size={24} />}>
          <Textos titulo="Como fazer" detalhe="Fotos e vídeos · precisa de sinal" />
        </ItemDeLink>
      </nav>
      <Sair naoEnviados={prontidao.pendentes} />
    </div>
  );
}
