import type { LinhaDoLote, PacoteDoCampo } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { rotuloDaLinha } from '../apoioDoRebanho.ts';
import { ultimaPesagem, type PesoDigitado } from '../regrasDaPesagem.ts';
import { NumeroDoCampo } from '../../../componentes/NumeroDoCampo.tsx';

export type PropsLinhaDePesagem = {
  readonly foto: PacoteDoCampo;
  readonly linha: LinhaDoLote;
  readonly digitado: PesoDigitado;
  readonly aoMudar: (mudanca: Partial<PesoDigitado>) => void;
};

export function LinhaDePesagem({ foto, linha, digitado, aoMudar }: PropsLinhaDePesagem) {
  const nome = rotuloDaLinha(foto, linha);
  return (
    <li className="flex min-h-18 items-center gap-2 border-b border-border px-3 py-2 last:border-b-0">
      <span className="flex min-w-0 grow flex-col">
        <span className="text-base leading-5 font-semibold">{nome}</span>
        <span className="text-base leading-5">{`${numero(linha.cabecas)} cab · ${ultimaPesagem(linha)}`}</span>
      </span>
      <div className="w-32 shrink-0">
        <NumeroDoCampo
          rotulo={`Peso médio · ${nome}`}
          estiloDoRotulo="oculto"
          tamanho="compacto"
          unidade="kg"
          placeholder="—"
          valor={digitado.peso}
          aspecto={digitado.peso.trim() === '' ? 'vazio' : 'cheio'}
          aoMudar={(peso) => {
            aoMudar({ peso });
          }}
        />
      </div>
    </li>
  );
}
