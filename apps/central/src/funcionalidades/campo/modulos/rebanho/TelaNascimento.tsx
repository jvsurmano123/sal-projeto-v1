import { numero } from '../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CampoDeObservacao } from './componentes/CampoDeObservacao.tsx';
import { LinhasDoNascimento } from './componentes/LinhasDoNascimento.tsx';
import { LoteEDia } from './componentes/LoteEDia.tsx';
import { MoldeDeLancamento } from './componentes/MoldeDeLancamento.tsx';
import { fatoDoNascimento, NASCIMENTO_INICIAL, oQueFaltaNoNascimento, totalDosNascidos } from './regrasDoNascimento.ts';
import { useLancarNoRebanho } from './useLancarNoRebanho.ts';
import { useLotesDoRebanho } from './useLotesDoRebanho.ts';
import { useValores } from './useValores.ts';

export const prancheta = 'T-541' as const;

export function TelaNascimento() {
  const { campo } = useFazendaNoCampo();
  const lotes = useLotesDoRebanho().lotes.filter(({ composicao }) => composicao.some(({ sexo }) => sexo === 'femea'));
  const lancamento = useLancarNoRebanho();
  const { valores, mudar, limpar } = useValores(NASCIMENTO_INICIAL);
  const total = totalDosNascidos(valores);
  const oQueFalta = oQueFaltaNoNascimento(valores);
  return (
    <MoldeDeLancamento
      titulo="Nascimento"
      subtitulo="Bezerros nascidos ao pé da vaca"
      tipoDaVoz="nascimento"
      rotuloDoBotao="Salvar nascimento"
      lancamento={lancamento}
      resumoDoSalvo={`${numero(total)} bezerros ao pé.`}
      aoSalvar={() => {
        void lancamento.enviar(fatoDoNascimento(campo.foto, valores));
      }}
      aoLancarOutro={limpar}
      {...(oQueFalta === undefined ? {} : { oQueFalta })}
    >
      <LoteEDia
        lotes={lotes}
        rotulo="Lote das mães"
        valor={valores.loteId}
        aoMudar={(loteId) => {
          mudar({ loteId });
        }}
      />
      <LinhasDoNascimento foto={campo.foto} valores={valores} mudar={mudar} />
      <p className="flex items-center justify-between border-l-4 border-status-ok bg-status-ok-soft p-3 text-base">
        <span>Total ao pé</span>
        <span className="font-semibold tabular-nums">{`${numero(total)} cab`}</span>
      </p>
      <CampoDeObservacao
        valor={valores.observacao}
        aoMudar={(observacao) => {
          mudar({ observacao });
        }}
      />
    </MoldeDeLancamento>
  );
}
