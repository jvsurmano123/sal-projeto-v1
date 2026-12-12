import { CAMPOS_DOS_DADOS_TECNICOS, type DadosTecnicosDoChamado } from '@central/dominio';
import { Botao } from '@central/ui';
import type { CapturaDaTela } from '../portas.ts';
import { ROTULO_DO_DADO_TECNICO, TEXTO_DO_SUPORTE_VE_A_CAPTURA } from '../textos.ts';

export function PreviaDaCaptura(props: { readonly captura: CapturaDaTela | null; readonly aoRemover: () => void }) {
  return (
    <section aria-labelledby="captura-da-tela" className="flex flex-col gap-2">
      <h3 id="captura-da-tela" className="text-sm font-medium text-foreground">
        Captura da tela
      </h3>
      {props.captura === null ? (
        <p className="text-sm text-muted-foreground">Sem captura da tela: o chamado vai só com o texto.</p>
      ) : (
        <>
          <img
            src={`data:image/jpeg;base64,${props.captura.jpegBase64}`}
            alt="Captura da tela que vai junto com o chamado"
            className="max-h-64 w-full border border-border bg-secondary object-contain object-top"
          />
          <p role="note" className="text-sm font-medium text-foreground">
            {TEXTO_DO_SUPORTE_VE_A_CAPTURA}
          </p>
          <div>
            <Botao variante="secundario" className="min-h-11" onClick={props.aoRemover}>
              Remover captura
            </Botao>
          </div>
        </>
      )}
    </section>
  );
}

function valorDoDado(tecnicos: DadosTecnicosDoChamado, campo: (typeof CAMPOS_DOS_DADOS_TECNICOS)[number]): string {
  if (campo === 'conexao') return tecnicos.conexao === 'online' ? 'Com internet' : 'Sem internet';
  return tecnicos[campo] ?? 'Nenhum';
}

export function DadosTecnicos({ tecnicos }: { readonly tecnicos: DadosTecnicosDoChamado }) {
  return (
    <section aria-labelledby="dados-tecnicos" className="flex flex-col gap-2">
      <h3 id="dados-tecnicos" className="text-sm font-medium text-foreground">
        Vai junto com o chamado
      </h3>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 border border-border bg-secondary p-3 text-sm">
        {CAMPOS_DOS_DADOS_TECNICOS.map((campo) => (
          <div key={campo} className="contents">
            <dt className="text-muted-foreground">{ROTULO_DO_DADO_TECNICO[campo]}</dt>
            <dd className="break-words text-foreground">{valorDoDado(tecnicos, campo)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">Nenhuma senha, chave ou token vai junto.</p>
    </section>
  );
}
