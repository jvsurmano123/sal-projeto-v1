import { Link } from 'react-router';
import { AvisoDeAcesso } from '../componentes/AvisoDeAcesso';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import { CAMINHO_DE_ENTRAR } from '../caminhos';

export const prancheta = 'T-001' as const;

const SECUNDARIO =
  'flex h-12 items-center justify-center border border-input bg-card text-sm font-medium text-foreground hover:border-foreground hover:bg-secondary';

function AvisoDoSms() {
  return (
    <AvisoDeAcesso tom="offline" titulo="Entrar por celular indisponível">
      Indisponível: falta configurar o provedor de SMS. Use o e-mail e a senha.
    </AvisoDeAcesso>
  );
}

export function TelaEntrarComCelular() {
  return (
    <MolduraDeAcesso>
      <CabecalhoDeAcesso titulo="Entrar na Central">
        O acesso por celular depende de um provedor de SMS.
      </CabecalhoDeAcesso>
      <div className="flex flex-col gap-4 pt-4 md:pt-0">
        <AvisoDoSms />
        <Link to={CAMINHO_DE_ENTRAR} className={SECUNDARIO}>
          Entrar com e-mail e senha
        </Link>
      </div>
    </MolduraDeAcesso>
  );
}

export function TelaCadastrarCelular() {
  return (
    <MolduraDeAcesso>
      <CabecalhoDeAcesso titulo="Cadastrar celular">
        O cadastro de celular depende de um provedor de SMS.
      </CabecalhoDeAcesso>
      <div className="flex flex-col gap-4 pt-4 md:pt-0">
        <AvisoDoSms />
        <Link to="/" className={SECUNDARIO}>
          Voltar para a Central
        </Link>
      </div>
    </MolduraDeAcesso>
  );
}
