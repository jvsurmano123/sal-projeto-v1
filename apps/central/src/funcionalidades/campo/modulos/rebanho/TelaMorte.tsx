import { FotoDoLancamento } from '../../componentes/FotoDoLancamento.tsx';
import { useFotoDoLancamento } from '../../componentes/useFotoDoLancamento.ts';
import { numero } from '../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CamposDaMorte } from './componentes/CamposDaMorte.tsx';
import { MoldeDeLancamento } from './componentes/MoldeDeLancamento.tsx';
import { fatoDaMorte, MORTE_INICIAL, situacaoDaMorte } from './regrasDaMorte.ts';
import { useLancarNoRebanho } from './useLancarNoRebanho.ts';
import { useLotesDoRebanho } from './useLotesDoRebanho.ts';
import { useValores } from './useValores.ts';

export const prancheta = 'T-542' as const;

export function TelaMorte() {
  const { campo } = useFazendaNoCampo();
  const { lotes } = useLotesDoRebanho();
  const lancamento = useLancarNoRebanho();
  const foto = useFotoDoLancamento();
  const { valores, mudar, limpar } = useValores(MORTE_INICIAL);
  const situacao = situacaoDaMorte(campo.foto, lotes, valores);
  const fato = fatoDaMorte(situacao, valores);
  return (
    <MoldeDeLancamento
      titulo="Morte"
      subtitulo="Baixa de animais do lote"
      tipoDaVoz="morte"
      rotuloDoBotao="Salvar morte"
      lancamento={lancamento}
      resumoDoSalvo={`${numero(situacao.cabecas ?? 0)} cab baixadas de ${situacao.lote?.nome ?? 'lote'}.`}
      aoSalvar={() => {
        if (fato === null) return;
        void lancamento.enviar(fato).then((salvo) => {
          if (salvo !== null) void foto.anexarAoEvento(salvo.id);
        });
      }}
      aoLancarOutro={limpar}
      {...(situacao.oQueFalta === undefined ? {} : { oQueFalta: situacao.oQueFalta })}
    >
      <CamposDaMorte foto={campo.foto} lotes={lotes} valores={valores} situacao={situacao} mudar={mudar} />
      <FotoDoLancamento rotulo="Foto (opcional)" foto={foto.foto} aoTrocar={foto.escolher} />
    </MoldeDeLancamento>
  );
}
