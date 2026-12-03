import type { LinhaDoLote, PacoteDoCampo } from '@central/dominio';
import { NumeroComUnidade } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { rotuloDaLinha } from '../apoioDoRebanho.ts';
import { ultimaPesagem, type PesoDigitado } from '../regrasDaPesagem.ts';

export type PropsLinhaDePesagem = {
  readonly foto: PacoteDoCampo;
  readonly linha: LinhaDoLote;
  readonly digitado: PesoDigitado;
  readonly aoMudar: (mudanca: Partial<PesoDigitado>) => void;
};

export function LinhaDePesagem({ foto, linha, digitado, aoMudar }: PropsLinhaDePesagem) {
  const nome = rotuloDaLinha(foto, linha);
  return (
    <li className="flex flex-col gap-2 border-b border-border p-3 last:border-b-0">
      <span className="text-base leading-5 font-semibold">{nome}</span>
      <span className="text-base leading-5">{`${numero(linha.cabecas)} cab · ${ultimaPesagem(linha)}`}</span>
      <div className="grid grid-cols-2 gap-3">
        <NumeroComUnidade
          rotulo={`Peso médio · ${nome}`}
          unidade="kg"
          placeholder="—"
          value={digitado.peso}
          onChange={(evento) => {
            aoMudar({ peso: evento.target.value });
          }}
        />
        <NumeroComUnidade
          rotulo={`Animais pesados · ${nome}`}
          unidade="cab"
          inputMode="numeric"
          placeholder="—"
          value={digitado.pesados}
          onChange={(evento) => {
            aoMudar({ pesados: evento.target.value });
          }}
        />
      </div>
    </li>
  );
}
