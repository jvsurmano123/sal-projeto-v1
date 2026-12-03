import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { NumeroComUnidade } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { lerInteiro, rotuloDaLinha } from '../apoioDoRebanho.ts';
import type { Digitadas } from '../linhasQueSaem.ts';

export type PropsLinhasQueSaem = {
  readonly foto: PacoteDoCampo;
  readonly lote: LoteDoCampo | undefined;
  readonly digitadas: Digitadas;
  readonly aoMudar: (linhaId: string, texto: string) => void;
  readonly titulo?: string;
};

export function LinhasQueSaem({ foto, lote, digitadas, aoMudar, titulo = 'Quantos saíram' }: PropsLinhasQueSaem) {
  const linhas = (lote?.composicao ?? []).filter(({ cabecas }) => cabecas > 0);
  if (lote === undefined) return null;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="pb-1 text-base leading-5 font-semibold">{titulo}</legend>
      {linhas.map((linha) => {
        const nome = rotuloDaLinha(foto, linha);
        const acima = (lerInteiro(digitadas[linha.id] ?? '') ?? 0) > linha.cabecas;
        return (
          <NumeroComUnidade
            key={linha.id}
            rotulo={`${nome} · há ${numero(linha.cabecas)} cab`}
            unidade="cab"
            inputMode="numeric"
            placeholder="0"
            value={digitadas[linha.id] ?? ''}
            onChange={(evento) => {
              aoMudar(linha.id, evento.target.value);
            }}
            erro={acima ? `Passa do lote: só há ${numero(linha.cabecas)} cabeças.` : undefined}
          />
        );
      })}
    </fieldset>
  );
}
