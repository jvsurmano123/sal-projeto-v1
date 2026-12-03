import { FotoDoLancamento } from '../../componentes/FotoDoLancamento.tsx';
import { useFotoDoLancamento } from '../../componentes/useFotoDoLancamento.ts';
import { numero } from '../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { AbasDoComercio, type AbaDoComercio } from './componentes/AbasDoComercio.tsx';
import { AvisoDeAprovacao } from './componentes/AvisoDeAprovacao.tsx';
import { CamposDoRomaneio } from './componentes/CamposDoRomaneio.tsx';
import { LinhasQueSaem } from './componentes/LinhasQueSaem.tsx';
import { LoteEDia } from './componentes/LoteEDia.tsx';
import { MoldeDeLancamento } from './componentes/MoldeDeLancamento.tsx';
import { totalQueSai } from './linhasQueSaem.ts';
import { fatoDaSaida, SAIDA_INICIAL, situacaoDaSaida, type TipoDeSaida } from './regrasDaSaida.ts';
import { useDecisaoDaAcao } from './useDecisaoDaAcao.ts';
import { useLancarNoRebanho } from './useLancarNoRebanho.ts';
import { useLotesDoRebanho } from './useLotesDoRebanho.ts';
import { useValores } from './useValores.ts';

export type PropsFormularioDeSaida = {
  readonly tipo: TipoDeSaida;
  readonly aoMudarAba: (aba: AbaDoComercio) => void;
};

export function FormularioDeSaida({ tipo, aoMudarAba }: PropsFormularioDeSaida) {
  const { campo } = useFazendaNoCampo();
  const { lotes } = useLotesDoRebanho();
  const decisao = useDecisaoDaAcao('comprar_vender_ou_abater');
  const lancamento = useLancarNoRebanho();
  const foto = useFotoDoLancamento();
  const { valores, mudar, limpar } = useValores(SAIDA_INICIAL);
  const situacao = situacaoDaSaida(tipo, lotes, valores);
  const fato = fatoDaSaida(tipo, situacao, valores);
  const nome = tipo === 'venda' ? 'Venda' : 'Abate';
  return (
    <MoldeDeLancamento
      titulo="Compra, venda e abate"
      subtitulo={nome}
      tipoDaVoz={tipo}
      rotuloDoBotao={decisao === 'pode_com_aprovacao' ? 'Enviar para aprovação' : `Salvar ${nome.toLowerCase()}`}
      lancamento={lancamento}
      resumoDoSalvo={`${nome} de ${numero(totalQueSai(situacao.linhas))} cab de ${situacao.lote?.nome ?? 'lote'}.`}
      aoSalvar={() => {
        if (fato === null) return;
        void lancamento.enviar(fato).then((salvo) => {
          if (salvo !== null) void foto.anexarAoEvento(salvo.id);
        });
      }}
      aoLancarOutro={limpar}
      {...(situacao.oQueFalta === undefined ? {} : { oQueFalta: situacao.oQueFalta })}
    >
      <AbasDoComercio ativa={tipo} aoMudar={aoMudarAba}>
        <LoteEDia
          rotuloDoDia="Dia do embarque"
          lotes={lotes}
          valor={valores.loteId}
          aoMudar={(loteId) => {
            mudar({ loteId, digitadas: {} });
          }}
        />
        <LinhasQueSaem
          foto={campo.foto}
          lote={situacao.lote}
          digitadas={valores.digitadas}
          aoMudar={(id, texto) => {
            mudar({ digitadas: { ...valores.digitadas, [id]: texto } });
          }}
        />
        <CamposDoRomaneio tipo={tipo} valores={valores} situacao={situacao} mudar={mudar} />
        <FotoDoLancamento rotulo="Foto do romaneio (opcional)" foto={foto.foto} aoTrocar={foto.escolher} />
        <AvisoDeAprovacao decisao={decisao} cabecas={totalQueSai(situacao.linhas)} />
      </AbasDoComercio>
    </MoldeDeLancamento>
  );
}
