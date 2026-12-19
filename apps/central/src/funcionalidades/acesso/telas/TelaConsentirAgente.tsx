import type { AppDeIa, DecisaoDaConexao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useSearchParams } from 'react-router';
import { AvisoDeAcesso } from '../componentes/AvisoDeAcesso';
import { EsperaDoAcesso } from '../componentes/EsperaDoAcesso';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { useConexaoDeAgente } from '../dados/useConexaoDeAgente';

const LINK = 'text-sm font-medium text-primary underline-offset-4 hover:underline';

function irParaOApp(destino: string): void {
  window.location.assign(destino);
}

function enderecoVisivel(retorno: string): string {
  try {
    return new URL(retorno).host || retorno;
  } catch {
    return retorno;
  }
}

function Pergunta(props: {
  readonly app: AppDeIa;
  readonly retorno: string;
  readonly decidindo: DecisaoDaConexao | null;
  readonly aoDecidir: (decisao: DecisaoDaConexao) => void;
}) {
  const { app, retorno, decidindo, aoDecidir } = props;
  return (
    <div className="flex flex-col gap-4">
      <CabecalhoDeAcesso titulo={`Conectar o ${app.nome} à Central`}>
        O {app.nome} vai poder ver e fazer na Central o mesmo que você pode, em seu nome.
      </CabecalhoDeAcesso>
      <ul className="flex flex-col gap-2 border border-border bg-card p-4 text-sm leading-5 text-foreground">
        <li>Ele só alcança as fazendas e as áreas que você já vê no app.</li>
        <li>Cada ação fica registrada como feita pelo {app.nome}, no seu nome.</li>
        <li>Você desliga quando quiser em Perfil › Apps de IA conectados.</li>
      </ul>
      <p className="text-sm text-muted-foreground">
        Depois de permitir, você volta para{' '}
        <span className="font-medium text-foreground">{enderecoVisivel(retorno)}</span>.
      </p>
      <Botao
        className="h-12 justify-center"
        disabled={decidindo === 'recusar'}
        carregando={decidindo === 'aprovar'}
        textoCarregando="Conectando…"
        onClick={() => {
          aoDecidir('aprovar');
        }}
      >
        Permitir
      </Botao>
      <Botao
        variante="secundario"
        className="h-12 justify-center"
        disabled={decidindo === 'aprovar'}
        carregando={decidindo === 'recusar'}
        textoCarregando="Recusando…"
        onClick={() => {
          aoDecidir('recusar');
        }}
      >
        Recusar
      </Botao>
    </div>
  );
}

function Voltando(props: { readonly destino: string; readonly decisao: DecisaoDaConexao }) {
  return (
    <div className="flex flex-col gap-4">
      <CabecalhoDeAcesso titulo={props.decisao === 'aprovar' ? 'Conectado' : 'Conexão recusada'}>
        Voltando para o app de IA…
      </CabecalhoDeAcesso>
      <a className={LINK} href={props.destino}>
        Se não voltar sozinho, toque aqui
      </a>
    </div>
  );
}

export function TelaConsentirAgente({ irPara = irParaOApp }: { readonly irPara?: (destino: string) => void }) {
  const [parametros] = useSearchParams();
  const { estado, decidir } = useConexaoDeAgente(parametros.get('authorization_id'), irPara);
  return (
    <MolduraDeAcesso>
      {estado.tipo === 'abrindo' ? <EsperaDoAcesso /> : null}
      {estado.tipo === 'falhou' ? (
        <div className="flex flex-col gap-4">
          <CabecalhoDeAcesso titulo="Não deu para conectar">Nada foi liberado para o app de IA.</CabecalhoDeAcesso>
          <AvisoDeAcesso tom="perigo" titulo="O que fazer">
            {estado.texto}
          </AvisoDeAcesso>
        </div>
      ) : null}
      {estado.tipo === 'perguntando' ? (
        <Pergunta app={estado.app} retorno={estado.retorno} decidindo={estado.decidindo} aoDecidir={decidir} />
      ) : null}
      {estado.tipo === 'voltando' ? <Voltando destino={estado.destino} decisao={estado.decisao} /> : null}
    </MolduraDeAcesso>
  );
}
