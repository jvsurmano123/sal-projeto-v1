import type { SugestaoDeCategoria } from '@central/dominio';
import { sugestoesDeCategoria } from '@central/dominio';
import { Abas } from '@central/ui';
import { numero } from '../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { nomeDaCategoria } from './apoioDoRebanho.ts';
import { CamposDaDesmama } from './componentes/CamposDaDesmama.tsx';
import { MoldeDeLancamento } from './componentes/MoldeDeLancamento.tsx';
import { SugestoesPorIdade } from './componentes/SugestoesPorIdade.tsx';
import { DESMAMA_INICIAL, fatoDaDesmama, modoDoValor, situacaoDaDesmama } from './regrasDaDesmama.ts';
import { useLancarNoRebanho } from './useLancarNoRebanho.ts';
import { useLotesDoRebanho } from './useLotesDoRebanho.ts';
import { useValores } from './useValores.ts';

export const prancheta = 'T-546' as const;

const ABAS = [
  { id: 'desmama', rotulo: 'Desmama' },
  { id: 'mudanca_categoria', rotulo: 'Mudar categoria' },
];

export function TelaDesmama() {
  const { campo } = useFazendaNoCampo();
  const { lotes } = useLotesDoRebanho();
  const lancamento = useLancarNoRebanho();
  const { valores, mudar, limpar } = useValores(DESMAMA_INICIAL);
  const idsDosLotes = lotes.map(({ id }) => id);
  const sugestoes = sugestoesDeCategoria(campo.foto, campo.hoje).filter(({ lote }) => idsDosLotes.includes(lote.id));
  const situacao = situacaoDaDesmama(campo.foto, lotes, valores);
  const fato = fatoDaDesmama(situacao, valores);
  const aplicar = (sugestao: SugestaoDeCategoria) => {
    mudar({
      modo: 'mudanca_categoria',
      loteId: sugestao.lote.id,
      linhaId: sugestao.composicaoId,
      quantidade: String(sugestao.cabecas),
      paraId: sugestao.paraId,
    });
  };
  const desmama = valores.modo === 'desmama';
  return (
    <MoldeDeLancamento
      titulo="Desmama e categoria"
      subtitulo="Sugestões pela idade"
      tipoDaVoz={valores.modo}
      rotuloDoBotao={desmama ? 'Salvar desmama' : 'Salvar mudança'}
      lancamento={lancamento}
      resumoDoSalvo={`${numero(situacao.cabecas ?? 0)} cab para ${nomeDaCategoria(campo.foto, valores.paraId)}.`}
      aoSalvar={() => {
        if (fato !== null) void lancamento.enviar(fato);
      }}
      aoLancarOutro={limpar}
      {...(situacao.oQueFalta === undefined ? {} : { oQueFalta: situacao.oQueFalta })}
    >
      <SugestoesPorIdade foto={campo.foto} sugestoes={sugestoes} aoAplicar={aplicar} />
      <Abas
        rotulo="Tipo de mudança"
        abas={ABAS}
        ativa={valores.modo}
        aoMudar={(id) => {
          mudar({ modo: modoDoValor(id) });
        }}
      >
        <CamposDaDesmama foto={campo.foto} lotes={lotes} valores={valores} situacao={situacao} mudar={mudar} />
      </Abas>
    </MoldeDeLancamento>
  );
}
