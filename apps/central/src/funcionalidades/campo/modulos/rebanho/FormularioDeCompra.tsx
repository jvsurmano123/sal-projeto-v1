import { numero } from '../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { AbasDoComercio, type AbaDoComercio } from './componentes/AbasDoComercio.tsx';
import { AvisoDeAprovacao } from './componentes/AvisoDeAprovacao.tsx';
import { CamposDoDestinoDaCompra, CamposDosAnimaisComprados } from './componentes/CamposDaCompra.tsx';
import { MoldeDeLancamento } from './componentes/MoldeDeLancamento.tsx';
import { COMPRA_INICIAL, fatoDaCompra, situacaoDaCompra } from './regrasDaCompra.ts';
import { useDecisaoDaAcao } from './useDecisaoDaAcao.ts';
import { useLancarNoRebanho } from './useLancarNoRebanho.ts';
import { useValores } from './useValores.ts';

export type PropsFormularioDeCompra = { readonly aoMudarAba: (aba: AbaDoComercio) => void };

export function FormularioDeCompra({ aoMudarAba }: PropsFormularioDeCompra) {
  const { campo } = useFazendaNoCampo();
  const decisao = useDecisaoDaAcao('comprar_vender_ou_abater');
  const lancamento = useLancarNoRebanho();
  const { valores, mudar, limpar } = useValores(COMPRA_INICIAL);
  const situacao = situacaoDaCompra(campo.foto, valores);
  const fato = fatoDaCompra(campo.foto, campo.hoje, valores);
  return (
    <MoldeDeLancamento
      titulo="Compra, venda e abate"
      subtitulo="Compra"
      tipoDaVoz="compra"
      rotuloDoBotao="Salvar compra"
      lancamento={lancamento}
      resumoDoSalvo={`Compra de ${numero(situacao.cabecas ?? 0)} cab.`}
      aoSalvar={() => {
        if (fato !== null) void lancamento.enviar(fato);
      }}
      aoLancarOutro={limpar}
      {...(situacao.oQueFalta === undefined ? {} : { oQueFalta: situacao.oQueFalta })}
    >
      <AbasDoComercio ativa="compra" aoMudar={aoMudarAba}>
        <AvisoDeAprovacao decisao={decisao} />
        <CamposDoDestinoDaCompra foto={campo.foto} valores={valores} mudar={mudar} />
        <CamposDosAnimaisComprados foto={campo.foto} valores={valores} mudar={mudar} />
      </AbasDoComercio>
    </MoldeDeLancamento>
  );
}
