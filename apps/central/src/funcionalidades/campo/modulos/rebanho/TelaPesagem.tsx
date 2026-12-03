import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CampoDeCabecas } from './componentes/CampoDeCabecas.tsx';
import { LinhaDePesagem } from './componentes/LinhaDePesagem.tsx';
import { LoteEDia } from './componentes/LoteEDia.tsx';
import { MoldeDeLancamento } from './componentes/MoldeDeLancamento.tsx';
import {
  fatoDaPesagem,
  linhasComCabecas,
  linhasPesadas,
  oQueFaltaNaPesagem,
  PESAGEM_INICIAL,
  SEM_DIGITAR,
  type PesoDigitado,
} from './regrasDaPesagem.ts';
import { useLancarNoRebanho } from './useLancarNoRebanho.ts';
import { useLotesDoRebanho } from './useLotesDoRebanho.ts';
import { useValores } from './useValores.ts';

export const prancheta = 'T-544' as const;

export function TelaPesagem() {
  const { campo } = useFazendaNoCampo();
  const { lotes } = useLotesDoRebanho();
  const lancamento = useLancarNoRebanho();
  const { valores, mudar, limpar } = useValores(PESAGEM_INICIAL);
  const lote = lotes.find(({ id }) => id === valores.loteId);
  const oQueFalta = oQueFaltaNaPesagem(lote, valores);
  const fato = fatoDaPesagem(lote, valores);
  const mudarLinha = (id: string, mudanca: Partial<PesoDigitado>) => {
    mudar({ digitado: { ...valores.digitado, [id]: { ...(valores.digitado[id] ?? SEM_DIGITAR), ...mudanca } } });
  };
  return (
    <MoldeDeLancamento
      titulo="Pesagem"
      subtitulo="Peso médio por linha do lote"
      tipoDaVoz="pesagem"
      rotuloDoBotao="Salvar pesagem"
      lancamento={lancamento}
      resumoDoSalvo={`${String(linhasPesadas(lote, valores).length)} linhas pesadas em ${lote?.nome ?? 'lote'}.`}
      aoSalvar={() => {
        if (fato !== null) void lancamento.enviar(fato);
      }}
      aoLancarOutro={limpar}
      {...(oQueFalta === undefined ? {} : { oQueFalta })}
    >
      <LoteEDia
        diaEstreito
        lotes={lotes}
        valor={valores.loteId}
        aoMudar={(loteId) => {
          mudar({ loteId, digitado: {} });
        }}
      />
      <p className="text-base leading-5">
        Uma linha por categoria do lote. Deixe em branco a que não pesou: ela fica &ldquo;sem pesagem&rdquo;.
      </p>
      <ul className="flex flex-col border border-border bg-card">
        {linhasComCabecas(lote).map((linha) => (
          <LinhaDePesagem
            key={linha.id}
            foto={campo.foto}
            linha={linha}
            digitado={valores.digitado[linha.id] ?? SEM_DIGITAR}
            aoMudar={(mudanca) => {
              mudarLinha(linha.id, mudanca);
            }}
          />
        ))}
      </ul>
      <CampoDeCabecas
        rotulo="Quantos animais pesou? (amostra)"
        valor={valores.pesados}
        aoMudar={(pesados) => {
          mudar({ pesados });
        }}
      />
    </MoldeDeLancamento>
  );
}
