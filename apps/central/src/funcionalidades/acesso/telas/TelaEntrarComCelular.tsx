import { Botao } from '@central/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Entrada, SeloDeExemplo } from '../../comum';
import { CAMINHO_DE_ENTRAR, CAMINHOS_DE_EXEMPLO_DO_ACESSO } from '../caminhos';
import { AvisoDeAcesso } from '../componentes/AvisoDeAcesso';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';

export const prancheta = 'T-001' as const;

const DIGITOS_DO_CELULAR = 11;
const DIGITOS_DO_CODIGO = 6;

const soDigitos = (texto: string) => texto.replace(/\D/g, '');

function PedirCelular({ aoPedir }: { readonly aoPedir: (celular: string) => void }) {
  const { exemplos } = useCasosDeUso();
  const [celular, setCelular] = useState('');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const pedir = () => {
    if (soDigitos(celular).length !== DIGITOS_DO_CELULAR) {
      setErro('Faltam números. Celular tem 11 dígitos com o DDD.');
      return;
    }
    void exemplos.acesso.pedirCodigo(soDigitos(celular)).then(() => {
      aoPedir(celular);
    });
  };
  return (
    <>
      <Entrada
        rotulo="Número do celular"
        type="tel"
        autoComplete="tel-national"
        placeholder="(64) 99812-4410"
        valor={celular}
        erro={erro}
        aoMudar={setCelular}
      />
      <Botao className="h-12 justify-center" onClick={pedir}>
        Receber código
      </Botao>
    </>
  );
}

function ConferirCodigo({ celular }: { readonly celular: string }) {
  const { exemplos } = useCasosDeUso();
  const [codigo, setCodigo] = useState('');
  const [situacao, setSituacao] = useState<'digitando' | 'errado' | 'certo'>('digitando');
  return (
    <>
      <p className="text-sm">
        Exemplo: nenhuma mensagem foi enviada para {celular}. Use o código <strong>481206</strong>.
      </p>
      <Entrada
        rotulo="Código de 6 números"
        inputMode="numeric"
        autoComplete="one-time-code"
        valor={codigo}
        aoMudar={setCodigo}
      />
      {situacao === 'errado' ? (
        <AvisoDeAcesso tom="perigo" titulo="Código errado">
          Confira os números ou peça outro.
        </AvisoDeAcesso>
      ) : null}
      {situacao === 'certo' ? (
        <p role="status" className="text-sm font-medium">
          Código conferido. A entrada pelo celular ainda não está ligada: use o e-mail e a senha.
        </p>
      ) : null}
      <Botao
        className="h-12 justify-center"
        disabled={soDigitos(codigo).length !== DIGITOS_DO_CODIGO}
        onClick={() => {
          void exemplos.acesso.conferirCodigo(soDigitos(codigo)).then(({ ok }) => {
            setSituacao(ok ? 'certo' : 'errado');
          });
        }}
      >
        Entrar
      </Botao>
    </>
  );
}

function PassosDoCelular() {
  const [celular, setCelular] = useState<string | null>(null);
  return celular === null ? <PedirCelular aoPedir={setCelular} /> : <ConferirCodigo celular={celular} />;
}

const SECUNDARIO =
  'flex h-12 items-center justify-center border border-input bg-card text-sm font-medium text-foreground hover:border-foreground hover:bg-secondary';
const LINK = 'flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline';

export function TelaEntrarComCelular() {
  return (
    <MolduraDeAcesso>
      <CabecalhoDeAcesso titulo="Entrar na Central">
        Use o celular que a sua fazenda ou a Máxima cadastrou.
      </CabecalhoDeAcesso>
      <div className="flex flex-col gap-4 pt-4 md:pt-0">
        <SeloDeExemplo />
        <PassosDoCelular />
        <hr className="border-border" />
        <Link to={CAMINHO_DE_ENTRAR} className={SECUNDARIO}>
          Entrar com e-mail e senha (conta antiga)
        </Link>
        <p className="text-[13px] leading-5 text-muted-foreground">
          Ainda não tem acesso?{' '}
          <Link to={CAMINHOS_DE_EXEMPLO_DO_ACESSO.convite} className="font-medium text-primary hover:underline">
            Peça um convite
          </Link>{' '}
          ao dono da fazenda ou à sua consultora.
        </p>
      </div>
    </MolduraDeAcesso>
  );
}

export function TelaCadastrarCelular() {
  return (
    <MolduraDeAcesso>
      <CabecalhoDeAcesso titulo="Agora, o seu celular">
        A partir de agora você entra pelo celular, sem senha. Confirme o número uma vez.
      </CabecalhoDeAcesso>
      <div className="flex flex-col gap-4 pt-4 md:pt-0">
        <SeloDeExemplo />
        <PassosDoCelular />
        <Link to="/" className={LINK}>
          Fazer isso depois
        </Link>
      </div>
    </MolduraDeAcesso>
  );
}
