import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import type { AparelhoDoCampo, ChecagemDoAparelho } from '../../dados/useAparelhoDoCampo.ts';
import type { ProntidaoNaTela } from '../../dados/useProntidaoDoCampo.ts';
import { numero } from '../formatos.ts';
import { dataDosDados, horaDosDados, resumoDasPendencias, type ProntidaoDoCampo } from '../prontidao.ts';
import { AbrirDeNovo } from './AcaoDoCampo.tsx';
import { BaixarDados } from './BaixarDados.tsx';
import { Selo, SeloDaChecagem, SeloLendo, type TomDoSelo } from './SeloDoAparelho.tsx';
import { textoDaProtecao, textoDeAbrirSemSinal, textoDoRegistro, type TextoDoRegistro } from './textosDoAparelho.ts';

const BYTES_POR_GB = 1e9;
const BYTES_POR_MB = 1e6;

function tamanho(bytes: number): string {
  if (bytes >= BYTES_POR_GB) return `${numero(bytes / BYTES_POR_GB, 1)} GB`;
  return `${numero(Math.round(bytes / BYTES_POR_MB))} MB`;
}

function Secao({
  titulo,
  selo,
  children,
}: {
  readonly titulo: string;
  readonly selo: ReactNode;
  readonly children?: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 border-b border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="font-body text-base leading-5 font-semibold">
          {titulo}
        </h2>
        {selo}
      </div>
      {children}
    </section>
  );
}

function Linha({ rotulo, valor }: { readonly rotulo: string; readonly valor: number }) {
  return (
    <div className="flex justify-between gap-2 text-base leading-5.5 tabular-nums">
      <dt>{rotulo}</dt>
      <dd>{numero(valor)}</dd>
    </div>
  );
}

function SeloDosDados({ pacoteDeHoje }: Pick<ProntidaoDoCampo, 'pacoteDeHoje'>) {
  const { campo } = useFazendaNoCampo();
  if (pacoteDeHoje) return <Selo tom="ok">De hoje</Selo>;
  return <Selo tom="atencao">{campo.baixadoEm === '' ? 'Não baixados' : 'De outro dia'}</Selo>;
}

export function DadosDaFazenda({ prontidao }: { readonly prontidao: ProntidaoDoCampo }) {
  const { campo } = useFazendaNoCampo();
  const { foto } = campo;
  return (
    <Secao titulo="Dados da fazenda" selo={<SeloDosDados pacoteDeHoje={prontidao.pacoteDeHoje} />}>
      {campo.baixadoEm === '' ? (
        <p className="text-base leading-5">Ainda não baixados. Conecte à internet para baixar.</p>
      ) : (
        <>
          <p className="text-base leading-5">{`Baixados em ${dataDosDados(campo)}, às ${horaDosDados(campo)}`}</p>
          <dl className="flex flex-col gap-0.5">
            <Linha rotulo="Pastos" valor={foto.pastos.length} />
            <Linha rotulo="Lotes" valor={foto.lotes.filter(({ ativo }) => ativo).length} />
            <Linha rotulo="Instruções de cocho" valor={foto.cochosDosLotes.length} />
            <Linha rotulo="Suplementos e insumos" valor={foto.suplementos.length + foto.insumos.length} />
          </dl>
        </>
      )}
      {prontidao.pacoteDeHoje ? <BaixarDados vez="de_novo" /> : null}
    </Secao>
  );
}

export function LancamentosGuardados({ prontidao }: { readonly prontidao: ProntidaoDoCampo }) {
  const { fazendaId } = useFazendaNoCampo();
  return (
    <div className="flex min-h-16 items-center gap-3 border-b border-border px-4 py-2">
      <div className="flex min-w-0 grow flex-col gap-1">
        <h2 className="font-body text-base leading-5 font-semibold">Lançamentos guardados</h2>
        <p className="text-base leading-5">{resumoDasPendencias(prontidao)}</p>
      </div>
      <Link
        to={`/campo/${fazendaId}/pendencias`}
        aria-label="Ver lançamentos guardados"
        className="flex size-12 shrink-0 items-center justify-center text-base leading-5 font-semibold text-primary underline focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground"
      >
        Ver
      </Link>
    </div>
  );
}

const TOM_DO_REGISTRO: Readonly<Record<TextoDoRegistro['tipo'], TomDoSelo>> = {
  ok: 'ok',
  registrando: 'registrando',
  espera_internet: 'espera_internet',
  nao_registrado: 'atencao',
};

function AparelhoNoSeuNome({ registro }: Pick<ProntidaoNaTela, 'registro'>) {
  const { online } = useFazendaNoCampo();
  if (registro === 'lendo') return <Secao titulo="Aparelho no seu nome" selo={<SeloLendo />} />;
  const { tipo, selo, texto } = textoDoRegistro(registro, online ? 'com_internet' : 'sem_internet');
  return (
    <Secao titulo="Aparelho no seu nome" selo={<Selo tom={TOM_DO_REGISTRO[tipo]}>{selo}</Selo>}>
      <p className="text-base leading-5">{texto}</p>
      {registro === 'falhou' && online ? <AbrirDeNovo /> : null}
    </Secao>
  );
}

function CentralNaTelaInicial({ instalado }: { readonly instalado: ChecagemDoAparelho }) {
  if (instalado === 'nao') {
    return (
      <Secao titulo="Central na tela inicial" selo={null}>
        <p className="text-base leading-5">Opcional. Não impede de lançar.</p>
      </Secao>
    );
  }
  const selo = instalado === 'sim' ? <Selo tom="ok">Instalada</Selo> : <SeloDaChecagem checagem="sem_suporte" />;
  return <Secao titulo="Central na tela inicial" selo={selo} />;
}

function espacoUsado({ usoEmBytes, cotaEmBytes }: AparelhoDoCampo): string {
  if (usoEmBytes === null || cotaEmBytes === null) return '';
  return ` Espaço usado: ${tamanho(usoEmBytes)} de ${tamanho(cotaEmBytes)}.`;
}

export function SecoesDoAparelho({ prontidao, aparelho, registro }: ProntidaoNaTela) {
  const { online } = useFazendaNoCampo();
  const lendo = aparelho.leitura === 'lendo';
  const guardados = prontidao.pendentes + prontidao.problemas;
  const conexao = online ? 'com_internet' : 'sem_internet';
  return (
    <>
      <Secao
        titulo="Abrir sem sinal"
        selo={lendo ? <SeloLendo /> : <SeloDaChecagem checagem={aparelho.abreSemSinal} />}
      >
        {lendo ? null : (
          <p className="text-base leading-5">{textoDeAbrirSemSinal(aparelho.abreSemSinal, { conexao, guardados })}</p>
        )}
      </Secao>
      <AparelhoNoSeuNome registro={registro} />
      {lendo ? (
        <Secao titulo="Central na tela inicial" selo={<SeloLendo />} />
      ) : (
        <CentralNaTelaInicial instalado={aparelho.instalado} />
      )}
      <Secao
        titulo="Proteção dos dados"
        selo={lendo ? <SeloLendo /> : <SeloDaChecagem checagem={aparelho.protegido} />}
      >
        {lendo ? null : (
          <p className="text-base leading-5">{`${textoDaProtecao(aparelho.protegido)}${espacoUsado(aparelho)}`}</p>
        )}
      </Secao>
    </>
  );
}
