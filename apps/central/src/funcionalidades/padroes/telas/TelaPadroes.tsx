import { usePapeisDaSessao } from '../../acesso';
import { CabecalhoDaPagina, ehDiretoriaTecnica, MolduraDaPagina, TelaSemPermissao } from '../../casca';

export function TelaPadroes() {
  const papeis = usePapeisDaSessao();
  if (!ehDiretoriaTecnica(papeis)) {
    return (
      <TelaSemPermissao titulo="Os Padrões Máxima são da diretoria técnica">
        Só a diretoria técnica mantém os padrões. Se um padrão precisar mudar, fale com ela.
      </TelaSemPermissao>
    );
  }
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Padrões Máxima" titulo="Padrões e versões">
        Em construção: forrageiras, parâmetros de manejo e categorias entram nas próximas entregas do Núcleo.
      </CabecalhoDaPagina>
    </MolduraDaPagina>
  );
}
