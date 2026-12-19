import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CartaoDasPreferencias, CartaoDosAppsConectados } from '../../acesso';
import { CartaoDaConta, CartaoDaIdentidade } from '../componentes/CartoesDoPerfil.tsx';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { PerfilDoConsultor } from '../tipos.ts';

export const prancheta = 'T-007' as const;

function CorpoDoPerfil({ perfil }: { readonly perfil: PerfilDoConsultor }) {
  return (
    <>
      <CartaoDaIdentidade perfil={perfil} />
      <CartaoDasPreferencias origem={perfil.origem} avisoNoCelular="mostrar" />
      {perfil.origem === 'banco' ? <CartaoDosAppsConectados /> : null}
      <CartaoDaConta perfil={perfil} />
    </>
  );
}

export function TelaPerfil() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerPerfil}
      origemDe={origemDosDados}
      sobretitulo="Conta"
      titulo="Perfil e preferências"
    >
      {(perfil) => <CorpoDoPerfil perfil={perfil} />}
    </TelaDeExemplo>
  );
}
