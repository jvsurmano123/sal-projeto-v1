import { CabecalhoDeTela, cn } from '@central/ui';
import { CircleCheck, Download, LoaderCircle, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { diaCurto, numero } from '../componentes/formatos.ts';
import { diaDoPacote, prontidaoDoCampo } from '../componentes/prontidao.ts';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useAparelhoDoCampo, type AparelhoDoCampo, type ChecagemDoAparelho } from '../dados/useAparelhoDoCampo.ts';
import { ApoioDaTela } from '../../casca/componentes/ApoioDaTela.tsx';

export const prancheta = 'T-502' as const;

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

type Tom = 'ok' | 'atencao' | 'neutro';

const COR_DO_SELO: Readonly<Record<Tom, string>> = {
  ok: 'bg-status-ok-soft text-status-ok',
  atencao: 'bg-status-warning-soft text-status-warning',
  neutro: 'bg-status-offline-soft text-status-offline',
};

function Selo({ tom, children }: { readonly tom: Tom; readonly children: ReactNode }) {
  return (
    <span className={cn('shrink-0 rounded-[3px] px-2 py-0.75 text-base leading-4 font-semibold', COR_DO_SELO[tom])}>
      {children}
    </span>
  );
}

function SeloDaChecagem({ checagem }: { readonly checagem: ChecagemDoAparelho }) {
  if (checagem === 'sim') return <Selo tom="ok">✓ Ok</Selo>;
  if (checagem === 'nao') return <Selo tom="atencao">Falta</Selo>;
  return <Selo tom="neutro">Não dá para saber</Selo>;
}

function horaCurta(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function tamanho(bytes: number): string {
  return bytes >= 1e9 ? `${numero(bytes / 1e9, 1)} GB` : `${numero(Math.round(bytes / 1e6))} MB`;
}

function Linha({ rotulo, valor }: { readonly rotulo: string; readonly valor: number }) {
  return (
    <div className="flex justify-between text-base leading-5.5 tabular-nums">
      <dt>{rotulo}</dt>
      <dd>{numero(valor)}</dd>
    </div>
  );
}

function Item({
  titulo,
  detalhe,
  children,
}: {
  readonly titulo: string;
  readonly detalhe: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-h-16 items-center gap-3 border-b border-border px-4 py-3">
      <div className="flex grow flex-col">
        <h2 className="font-body text-base leading-5 font-semibold">{titulo}</h2>
        <p className="text-base leading-4.5">{detalhe}</p>
      </div>
      {children}
    </div>
  );
}

function BotaoDePreparar() {
  const { online, envio, sincronizar } = useFazendaNoCampo();
  const baixando = envio.tipo === 'enviando';
  return (
    <button
      type="button"
      disabled={baixando || !online}
      onClick={() => void sincronizar()}
      className={cn(
        'flex h-18 items-center justify-center gap-2.5 text-xl leading-6 font-semibold active:scale-[0.98]',
        FOCO,
        online
          ? 'bg-primary text-primary-foreground active:bg-success disabled:opacity-85'
          : 'border-2 border-dashed border-input bg-secondary text-foreground',
      )}
    >
      {baixando ? (
        <LoaderCircle aria-hidden="true" size={24} className="motion-safe:animate-spin" />
      ) : (
        <Download aria-hidden="true" size={24} strokeWidth={2.5} />
      )}
      {baixando ? 'Baixando…' : online ? 'Preparar para o campo' : 'Sem sinal: conecte para preparar'}
    </button>
  );
}

function BlocoDoQueFalta({ faltas }: { readonly faltas: ReadonlyArray<string> }) {
  const pronto = faltas.length === 0;
  return (
    <section
      className={cn(
        'flex flex-col gap-3 border-b-2 p-4',
        pronto ? 'border-status-ok bg-status-ok-soft' : 'border-status-warning bg-status-warning-soft',
      )}
    >
      <p
        className={cn(
          'flex items-center gap-2.5 text-lg leading-5.5 font-bold',
          pronto ? 'text-status-ok' : 'text-status-warning',
        )}
      >
        {pronto ? <CircleCheck aria-hidden="true" size={24} /> : <TriangleAlert aria-hidden="true" size={24} />}
        {pronto ? 'Pronto: pode lançar sem sinal' : 'Ainda não está pronto'}
      </p>
      {pronto ? null : (
        <>
          <p className="text-base leading-4.5 font-semibold">O que falta:</p>
          <ul className="flex flex-col gap-1 text-base leading-5">
            {faltas.map((falta) => (
              <li key={falta}>{`• ${falta}`}</li>
            ))}
          </ul>
        </>
      )}
      <BotaoDePreparar />
    </section>
  );
}

function DadosNoAparelho() {
  const { campo } = useFazendaNoCampo();
  const { foto } = campo;
  const deHoje = diaDoPacote(campo) === campo.hoje;
  return (
    <section aria-labelledby="dados-no-aparelho" className="flex flex-col gap-2 border-b border-border p-4">
      <div className="flex items-center justify-between">
        <h2 id="dados-no-aparelho" className="font-body text-base leading-5 font-semibold">
          Dados no aparelho
        </h2>
        <Selo tom={deHoje ? 'ok' : 'atencao'}>{deHoje ? 'De hoje' : 'Antigo'}</Selo>
      </div>
      <p className="text-base leading-5">
        {campo.baixadoEm === ''
          ? 'Fazenda ainda não baixada: sincronize com sinal.'
          : `Último pacote: ${diaCurto(diaDoPacote(campo))} às ${horaCurta(campo.baixadoEm)}`}
      </p>
      <dl className="flex flex-col gap-0.5">
        <Linha rotulo="Pastos" valor={foto.pastos.length} />
        <Linha rotulo="Lotes" valor={foto.lotes.filter(({ ativo }) => ativo).length} />
        <Linha rotulo="Instruções de cocho" valor={foto.cochosDosLotes.length} />
        <Linha rotulo="Suplementos e insumos" valor={foto.suplementos.length + foto.insumos.length} />
      </dl>
    </section>
  );
}

function ProtecaoDosDados({
  aparelho,
  proteger,
}: {
  readonly aparelho: AparelhoDoCampo;
  readonly proteger: () => Promise<void>;
}) {
  const uso =
    aparelho.usoEmBytes === null || aparelho.cotaEmBytes === null
      ? ''
      : ` Usando ${tamanho(aparelho.usoEmBytes)} de ${tamanho(aparelho.cotaEmBytes)}.`;
  const texto =
    aparelho.protegido === 'sim'
      ? 'Dados protegidos: o celular não apaga sozinho.'
      : 'Dados não protegidos: o celular pode apagar se faltar espaço.';
  return (
    <section aria-labelledby="protecao" className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between">
        <h2 id="protecao" className="font-body text-base leading-5 font-semibold">
          Proteção dos dados
        </h2>
        <SeloDaChecagem checagem={aparelho.protegido} />
      </div>
      <p className="text-base leading-5">{`${texto}${uso}`}</p>
      {aparelho.protegido === 'nao' ? (
        <button
          type="button"
          onClick={() => void proteger()}
          className={cn(
            'flex h-14 items-center justify-center border-2 border-foreground text-[17px] leading-5.5 font-semibold active:bg-secondary',
            FOCO,
          )}
        >
          Proteger dados no aparelho
        </button>
      ) : null}
    </section>
  );
}

export function TelaProntoParaOCampo() {
  const { campo, retiroId, perfil, fazendaId } = useFazendaNoCampo();
  const { aparelho, proteger } = useAparelhoDoCampo();
  const navegar = useNavigate();
  const prontidao = prontidaoDoCampo(campo, { retiroId, usuarioId: perfil.usuarioId, protegido: aparelho.protegido });
  const base = `/campo/${fazendaId}`;
  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <CabecalhoDeTela
        titulo="Pronto para o campo"
        subtitulo="Este aparelho aguenta dias sem sinal?"
        acao={<ApoioDaTela densidade="campo" />}
        aoVoltar={() => {
          void navegar(`${base}/menu`);
        }}
      />
      <main id="conteudo" className="flex grow flex-col">
        <BlocoDoQueFalta faltas={prontidao.faltas} />
        <div className="flex flex-col bg-card">
          <DadosNoAparelho />
          <Item
            titulo="Envios pendentes"
            detalhe={`${String(prontidao.pendentes)} ${prontidao.pendentes === 1 ? 'registro aguardando' : 'registros aguardando'} envio`}
          >
            <Link to={`${base}/pendencias`} className={cn('text-base leading-4.5 font-semibold text-primary', FOCO)}>
              Ver ›
            </Link>
          </Item>
          <Item titulo="App offline" detalhe="Abre sem sinal">
            <SeloDaChecagem checagem={aparelho.abreSemSinal} />
          </Item>
          <Item titulo="App no celular" detalhe="Instalado na tela inicial">
            <SeloDaChecagem checagem={aparelho.instalado} />
          </Item>
          <ProtecaoDosDados aparelho={aparelho} proteger={proteger} />
        </div>
      </main>
    </div>
  );
}
