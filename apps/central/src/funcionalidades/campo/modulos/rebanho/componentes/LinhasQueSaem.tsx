import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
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

export function LinhasQueSaem({ foto, lote, digitadas, aoMudar, titulo = 'Linhas que saíram' }: PropsLinhasQueSaem) {
  const linhas = (lote?.composicao ?? []).filter(({ cabecas }) => cabecas > 0);
  if (lote === undefined) return null;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-2 text-base leading-5 font-semibold">{titulo}</legend>
      <ul className="flex flex-col border border-border bg-card">
        {linhas.map((linha) => {
          const nome = rotuloDaLinha(foto, linha);
          const acima = (lerInteiro(digitadas[linha.id] ?? '') ?? 0) > linha.cabecas;
          const erro = `Passa do lote: só há ${numero(linha.cabecas)} cabeças.`;
          return (
            <li key={linha.id} className="flex flex-col gap-1 border-b border-border px-3 py-2 last:border-b-0">
              <div className="flex min-h-14 items-center gap-2">
                <span className="flex min-w-0 grow flex-col">
                  <span className="text-base leading-5 font-semibold">{nome}</span>
                  <span className="text-base leading-5">{`de ${numero(linha.cabecas)} no lote`}</span>
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`${nome} · há ${numero(linha.cabecas)} cab`}
                  aria-invalid={acima || undefined}
                  placeholder="0"
                  value={digitadas[linha.id] ?? ''}
                  onChange={(evento) => {
                    aoMudar(linha.id, evento.target.value);
                  }}
                  className="h-12 w-18 shrink-0 rounded-none border-2 border-foreground bg-card text-center text-lg font-semibold tabular-nums placeholder:font-normal placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground aria-invalid:border-destructive"
                />
              </div>
              {acima ? <p className="text-base leading-5 font-medium text-destructive">{erro}</p> : null}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
