import type { SugestaoDeCategoria } from '@central/dominio';
import { sugestoesDeCategoria } from '@central/dominio';
import { numero } from '../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { nomeDaCategoria } from './apoioDoRebanho.ts';
import { OpcoesEmFicha } from './componentes/OpcoesEmFicha.tsx';
import { CamposDaDesmama } from './componentes/CamposDaDesmama.tsx';
import { MoldeDeLancamento } from './componentes/MoldeDeLancamento.tsx';
import { SugestoesPorIdade } from './componentes/SugestoesPorIdade.tsx';
import {
  DESMAMA_INICIAL,
  fatoDaDesmama,
  modoDoValor,
  situacaoDaDesmama,
  type ModoDaMudanca,
} from './regrasDaDesmama.ts';
import { useLancarNoRebanho } from './useLancarNoRebanho.ts';
import { useLotesDoRebanho } from './useLotesDoRebanho.ts';
import { useValores } from './useValores.ts';

export const prancheta = 'T-546' as const;

const OPCOES = [
  { valor: 'desmama', rotulo: 'Desmama' },
  { valor: 'apartacao', rotulo: 'Apartação' },
  { valor: 'mudanca_categoria', rotulo: 'Categoria' },
];

function rotuloDoBotao(modo: ModoDaMudanca, cabecas: number | null): string {
  if (cabecas !== null && cabecas > 0) return `Salvar · ${numero(cabecas)} cab`;
  return modo === 'desmama' ? 'Salvar desmama' : modo === 'apartacao' ? 'Salvar apartação' : 'Salvar mudança';
}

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
  return (
    <MoldeDeLancamento
      titulo="Desmama e categoria"
      subtitulo="Sem peso · animais mudam de categoria"
      tipoDaVoz={valores.modo}
      rotuloDoBotao={rotuloDoBotao(valores.modo, situacao.cabecas)}
      lancamento={lancamento}
      resumoDoSalvo={`${numero(situacao.cabecas ?? 0)} cab para ${nomeDaCategoria(campo.foto, valores.paraId)}.`}
      aoSalvar={() => {
        if (fato !== null) void lancamento.enviar(fato);
      }}
      aoLancarOutro={limpar}
      {...(situacao.oQueFalta === undefined ? {} : { oQueFalta: situacao.oQueFalta })}
    >
      <SugestoesPorIdade foto={campo.foto} sugestoes={sugestoes} aoAplicar={aplicar} />
      <OpcoesEmFicha
        rotulo="O que aconteceu?"
        valor={valores.modo}
        opcoes={OPCOES}
        aoEscolher={(valor) => {
          mudar({ modo: modoDoValor(valor) });
        }}
      />
      <CamposDaDesmama foto={campo.foto} lotes={lotes} valores={valores} situacao={situacao} mudar={mudar} />
    </MoldeDeLancamento>
  );
}
