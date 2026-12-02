import type { PremissasDaFazenda } from '@central/aplicacao';
import type { AjusteLocalDaFazenda } from '@central/dominio';
import { Botao } from '@central/ui';
import { useId, useState, type SyntheticEvent } from 'react';
import { decimal } from '../exibicao.ts';

const CEM = 100;
const CASAS_DO_PERCENTUAL = 2;

type CampoAjustavel = 'ofertaDeForragemNasAguas' | 'ofertaDeForragemNaSeca' | 'consumoDoPesoVivo';

const CAMPOS: ReadonlyArray<{ readonly campo: CampoAjustavel; readonly rotulo: string }> = [
  { campo: 'ofertaDeForragemNasAguas', rotulo: 'Oferta de forragem nas águas' },
  { campo: 'ofertaDeForragemNaSeca', rotulo: 'Oferta de forragem na seca' },
  { campo: 'consumoDoPesoVivo', rotulo: 'Consumo' },
];

export type PropsDoEditorDasPremissas = {
  readonly premissas: PremissasDaFazenda;
  readonly salvando: boolean;
  readonly erro: string | undefined;
  readonly aoSalvar: (ajuste: AjusteLocalDaFazenda) => void;
  readonly aoCancelar: () => void;
};

type Textos = Readonly<Record<CampoAjustavel, string>>;

function emPercentual(fracao: number): string {
  return decimal(fracao * CEM, CASAS_DO_PERCENTUAL);
}

function paraFracao(texto: string): number {
  const numero = Number(texto.trim().replace(',', '.'));
  return texto.trim() === '' ? Number.NaN : numero / CEM;
}

export function montarAjuste(
  premissas: PremissasDaFazenda,
  textos: Textos,
  justificativa: string,
): AjusteLocalDaFazenda {
  const valores: Partial<Record<CampoAjustavel | 'mesDeInicioDasAguas', number>> = {};
  for (const { campo } of CAMPOS) {
    const atual = premissas[campo];
    const mudou = textos[campo] !== emPercentual(atual.valor);
    if (mudou) valores[campo] = paraFracao(textos[campo]);
    else if (atual.origem === 'ajuste_da_fazenda') valores[campo] = atual.valor;
  }
  if (premissas.mesDeInicioDasAguas.origem === 'ajuste_da_fazenda') {
    valores.mesDeInicioDasAguas = premissas.mesDeInicioDasAguas.valor;
  }
  return { justificativa, valores };
}

function textosIniciais(premissas: PremissasDaFazenda): Textos {
  return {
    ofertaDeForragemNasAguas: emPercentual(premissas.ofertaDeForragemNasAguas.valor),
    ofertaDeForragemNaSeca: emPercentual(premissas.ofertaDeForragemNaSeca.valor),
    consumoDoPesoVivo: emPercentual(premissas.consumoDoPesoVivo.valor),
  };
}

type PropsDoCampo = {
  readonly id: string;
  readonly valor: string;
  readonly idDoErro: string | undefined;
  readonly aoMudar: (valor: string) => void;
};

function CampoPercentual({
  id,
  rotulo,
  unidade,
  valor,
  idDoErro,
  aoMudar,
}: PropsDoCampo & { readonly rotulo: string; readonly unidade: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm leading-5 font-medium text-foreground">
        {rotulo}
      </label>
      <div className="flex h-10 border border-input bg-card focus-within:border-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
        <input
          id={id}
          inputMode="decimal"
          value={valor}
          aria-describedby={idDoErro}
          onChange={(evento) => {
            aoMudar(evento.target.value);
          }}
          className="w-20 bg-transparent px-3 text-right text-sm text-foreground tabular-nums outline-none"
        />
        <span className="flex items-center bg-secondary px-3 text-sm text-muted-foreground">{unidade}</span>
      </div>
    </div>
  );
}

function CampoDaJustificativa({ id, valor, idDoErro, aoMudar }: PropsDoCampo) {
  return (
    <div className="flex max-w-[640px] flex-col gap-1">
      <label htmlFor={id} className="text-sm leading-5 font-medium text-foreground">
        Por que esta fazenda foge do padrão Máxima
      </label>
      <input
        id={id}
        value={valor}
        aria-describedby={idDoErro}
        onChange={(evento) => {
          aoMudar(evento.target.value);
        }}
        className="h-10 border border-input bg-card px-3 text-sm text-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
    </div>
  );
}

export function EditorDasPremissasDaFazenda({
  premissas,
  salvando,
  erro,
  aoSalvar,
  aoCancelar,
}: PropsDoEditorDasPremissas) {
  const prefixo = useId();
  const [textos, setTextos] = useState(() => textosIniciais(premissas));
  const [justificativa, setJustificativa] = useState(premissas.justificativaDoAjuste ?? '');
  const idDoErro = `${prefixo}-erro`;
  const enviar = (evento: SyntheticEvent) => {
    evento.preventDefault();
    aoSalvar(montarAjuste(premissas, textos, justificativa));
  };
  return (
    <form
      aria-label="Ajuste das premissas da fazenda"
      onSubmit={enviar}
      className="flex flex-col gap-4 border-t border-border bg-secondary px-5 py-4"
    >
      <div className="flex flex-wrap gap-4">
        {CAMPOS.map(({ campo, rotulo }) => (
          <CampoPercentual
            key={campo}
            id={`${prefixo}-${campo}`}
            rotulo={rotulo}
            unidade={campo === 'consumoDoPesoVivo' ? '% do PV' : '%'}
            valor={textos[campo]}
            idDoErro={erro === undefined ? undefined : idDoErro}
            aoMudar={(valor) => {
              setTextos((atuais) => ({ ...atuais, [campo]: valor }));
            }}
          />
        ))}
      </div>
      <CampoDaJustificativa
        id={`${prefixo}-justificativa`}
        valor={justificativa}
        idDoErro={erro === undefined ? undefined : idDoErro}
        aoMudar={setJustificativa}
      />
      {erro === undefined ? null : (
        <p id={idDoErro} role="alert" className="text-sm leading-5 text-destructive">
          {erro}
        </p>
      )}
      <div className="flex gap-3">
        <Botao variante="secundario" type="button" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </Botao>
        <Botao variante="primario" type="submit" carregando={salvando} textoCarregando="Salvando ajuste…">
          Salvar ajuste da fazenda
        </Botao>
      </div>
    </form>
  );
}
