import { Botao } from '@central/ui';
import { useState } from 'react';
import { Entrada, Escolha, Gaveta, lerDecimal, Marcador } from '../../comum';
import type { LancamentoDeDespesa, VisitaDaDespesa } from '../tipos.ts';

type Tipo = LancamentoDeDespesa['tipo'];

export type DespesaDoFormulario = {
  readonly tipo: Exclude<Tipo, 'Km (odômetro)'>;
  readonly visitaId: string | null;
  readonly visita: string;
  readonly dia: string;
  readonly diaIso: string;
  readonly valor: number;
  readonly recibo: 'sim' | 'nao';
};

export type FotoDoRecibo = 'marcador' | 'indisponivel';

type Formulario = {
  readonly tipo: string;
  readonly visita: string;
  readonly dia: string;
  readonly valor: string;
  readonly recibo: 'sim' | 'nao';
};

const TIPOS = ['Pedágio', 'Hospedagem', 'Alimentação'].map((tipo) => ({ valor: tipo, rotulo: tipo }));
const SEM_VISITA = '';

function lerValor(texto: string) {
  const valor = lerDecimal(texto);
  return valor !== null && valor > 0 ? valor : null;
}

export function diaIsoDe(texto: string, hoje: string): string | null {
  const partes = /^(\d{1,2})\/(\d{1,2})$/.exec(texto.trim());
  if (partes === null) return null;
  const [, dia = '', mes = ''] = partes;
  const iso = `${hoje.slice(0, 4)}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
  return Number.isNaN(Date.parse(`${iso}T12:00:00Z`)) ? null : iso;
}

function tipoEscolhido(texto: string): DespesaDoFormulario['tipo'] {
  return texto === 'Hospedagem' || texto === 'Alimentação' ? texto : 'Pedágio';
}

function FotoDaDespesa(props: {
  readonly foto: FotoDoRecibo;
  readonly recibo: Formulario['recibo'];
  readonly mudar: (parte: Partial<Formulario>) => void;
}) {
  if (props.foto === 'indisponivel') {
    return (
      <p className="text-sm text-muted-foreground">
        Foto do recibo: o envio de arquivo ainda não está ligado. A despesa fica como &quot;falta foto&quot;.
      </p>
    );
  }
  return (
    <Marcador
      rotulo="Foto do recibo anexada"
      checked={props.recibo === 'sim'}
      aoMudar={(marcado) => {
        props.mudar({ recibo: marcado ? 'sim' : 'nao' });
      }}
    />
  );
}

function CamposDaDespesa(props: {
  readonly formulario: Formulario;
  readonly visitas: ReadonlyArray<VisitaDaDespesa>;
  readonly hoje: string;
  readonly foto: FotoDoRecibo;
  readonly tentou: 'sim' | 'nao';
  readonly mudar: (parte: Partial<Formulario>) => void;
}) {
  const { formulario, tentou, mudar } = props;
  const erroDoDia =
    tentou === 'sim' && diaIsoDe(formulario.dia, props.hoje) === null ? 'Informe o dia como dd/mm.' : undefined;
  const erroDoValor =
    tentou === 'sim' && lerValor(formulario.valor) === null ? 'Informe um valor maior que zero.' : undefined;
  const visitas = [
    ...props.visitas.map(({ id, rotulo }) => ({ valor: id, rotulo })),
    { valor: SEM_VISITA, rotulo: 'Sem visita' },
  ];
  return (
    <>
      <Escolha
        rotulo="Tipo"
        valor={formulario.tipo}
        opcoes={TIPOS}
        aoMudar={(tipo) => {
          mudar({ tipo });
        }}
      />
      <Escolha
        rotulo="Visita"
        valor={formulario.visita}
        opcoes={visitas}
        aoMudar={(visita) => {
          mudar({ visita });
        }}
      />
      <Entrada
        rotulo="Dia (dd/mm)"
        valor={formulario.dia}
        aoMudar={(dia) => {
          mudar({ dia });
        }}
        erro={erroDoDia}
      />
      <Entrada
        rotulo="Valor (R$)"
        inputMode="decimal"
        valor={formulario.valor}
        aoMudar={(valor) => {
          mudar({ valor });
        }}
        erro={erroDoValor}
      />
      <FotoDaDespesa foto={props.foto} recibo={formulario.recibo} mudar={mudar} />
    </>
  );
}

export function GavetaDeDespesa(props: {
  readonly visitas: ReadonlyArray<VisitaDaDespesa>;
  readonly hoje: string;
  readonly foto: FotoDoRecibo;
  readonly aoSalvar: (despesa: DespesaDoFormulario) => void;
  readonly aoFechar: () => void;
}) {
  const [formulario, setFormulario] = useState<Formulario>({
    tipo: 'Pedágio',
    visita: props.visitas[0]?.id ?? SEM_VISITA,
    dia: '',
    valor: '',
    recibo: 'nao',
  });
  const [tentou, setTentou] = useState<'sim' | 'nao'>('nao');
  const salvar = () => {
    setTentou('sim');
    const valor = lerValor(formulario.valor);
    const diaIso = diaIsoDe(formulario.dia, props.hoje);
    if (valor === null || diaIso === null) return;
    const visita = props.visitas.find(({ id }) => id === formulario.visita);
    props.aoSalvar({
      tipo: tipoEscolhido(formulario.tipo),
      visitaId: visita?.id ?? null,
      visita: visita?.rotulo ?? 'Sem visita',
      dia: formulario.dia.trim(),
      diaIso,
      valor,
      recibo: formulario.recibo,
    });
  };
  const rodape = (
    <>
      <Botao variante="secundario" onClick={props.aoFechar}>
        Cancelar
      </Botao>
      <Botao onClick={salvar}>Lançar despesa</Botao>
    </>
  );
  return (
    <Gaveta titulo="Lançar despesa" aoFechar={props.aoFechar} rodape={rodape}>
      <CamposDaDespesa
        formulario={formulario}
        visitas={props.visitas}
        hoje={props.hoje}
        foto={props.foto}
        tentou={tentou}
        mudar={(parte) => {
          setFormulario((atual) => ({ ...atual, ...parte }));
        }}
      />
    </Gaveta>
  );
}
