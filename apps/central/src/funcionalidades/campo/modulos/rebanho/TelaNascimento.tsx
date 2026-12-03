import { numero } from '../../componentes/formatos.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { mesEAno, nomeDoPasto, resumoDasMaes } from './apoioDoRebanho.ts';
import { CampoDeObservacao } from './componentes/CampoDeObservacao.tsx';
import { CampoDeSelecao } from '../../componentes/CampoDeSelecao.tsx';
import { DiaDoFato } from './componentes/DiaDoFato.tsx';
import { LinhasDoNascimento } from './componentes/LinhasDoNascimento.tsx';
import { MoldeDeLancamento } from './componentes/MoldeDeLancamento.tsx';
import { fatoDoNascimento, NASCIMENTO_INICIAL, oQueFaltaNoNascimento, totalDosNascidos } from './regrasDoNascimento.ts';
import { useLancarNoRebanho } from './useLancarNoRebanho.ts';
import { useLotesDoRebanho } from './useLotesDoRebanho.ts';
import { useValores } from './useValores.ts';

export const prancheta = 'T-541' as const;

function bezerros(total: number): string {
  return `${numero(total)} ${total === 1 ? 'bezerro' : 'bezerros'}`;
}

export function TelaNascimento() {
  const { campo } = useFazendaNoCampo();
  const lotes = useLotesDoRebanho().lotes.filter(({ composicao }) => composicao.some(({ sexo }) => sexo === 'femea'));
  const lancamento = useLancarNoRebanho();
  const { valores, mudar, limpar } = useValores(NASCIMENTO_INICIAL);
  const total = totalDosNascidos(valores);
  const oQueFalta = oQueFaltaNoNascimento(valores);
  const lote = lotes.find(({ id }) => id === valores.loteId);
  const dica = resumoDasMaes(campo.foto, lote);
  return (
    <MoldeDeLancamento
      titulo="Nascimento"
      subtitulo='Bezerros entram como "ao pé"'
      tipoDaVoz="nascimento"
      rotuloDoBotao={total > 0 ? `Salvar · ${bezerros(total)}` : 'Salvar nascimento'}
      lancamento={lancamento}
      resumoDoSalvo={`${bezerros(total)} ao pé.`}
      aoSalvar={() => {
        void lancamento.enviar(fatoDoNascimento(campo.foto, valores));
      }}
      aoLancarOutro={limpar}
      {...(oQueFalta === undefined ? {} : { oQueFalta })}
    >
      <div className="flex flex-col gap-4.5">
        <DiaDoFato rotulo="Dia do nascimento" completo dica="Não pode ser no futuro." />
        <CampoDeSelecao
          rotulo="Lote das mães"
          valor={valores.loteId}
          aoMudar={(loteId) => {
            mudar({ loteId });
          }}
          vazio="Escolha o lote"
          opcoes={lotes.map((atual) => ({
            valor: atual.id,
            rotulo: `${atual.nome} · ${nomeDoPasto(campo.foto, atual.pastoId)}`,
          }))}
          {...(dica === undefined ? {} : { dica })}
        />
        <div className="flex flex-col gap-2">
          <LinhasDoNascimento foto={campo.foto} valores={valores} mudar={mudar} />
          <p className="flex justify-between bg-secondary px-3 py-2.5 text-base leading-5">
            <span>Total</span>
            <span className="font-semibold tabular-nums">{`${bezerros(total)} · era ${mesEAno(campo.hoje)}`}</span>
          </p>
        </div>
        <CampoDeObservacao
          valor={valores.observacao}
          aoMudar={(observacao) => {
            mudar({ observacao });
          }}
        />
      </div>
    </MoldeDeLancamento>
  );
}
