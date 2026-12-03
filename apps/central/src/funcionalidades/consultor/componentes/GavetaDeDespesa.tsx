import { Botao } from '@central/ui';
import { useState } from 'react';
import { Entrada, Escolha, Gaveta, Marcador } from '../../comum';
import type { LancamentoDeDespesa } from '../tipos.ts';

type Tipo = LancamentoDeDespesa['tipo'];

type Formulario = {
  readonly tipo: string;
  readonly visita: string;
  readonly dia: string;
  readonly valor: string;
  readonly recibo: 'sim' | 'nao';
};

const TIPOS = ['Pedágio', 'Hospedagem', 'Alimentação'].map((tipo) => ({ valor: tipo, rotulo: tipo }));

function lerValor(texto: string) {
  const valor = Number(texto.replace(',', '.'));
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

function tipoEscolhido(texto: string): Tipo {
  return texto === 'Hospedagem' || texto === 'Alimentação' ? texto : 'Pedágio';
}

function CamposDaDespesa(props: {
  readonly formulario: Formulario;
  readonly visitas: ReadonlyArray<string>;
  readonly tentou: 'sim' | 'nao';
  readonly mudar: (parte: Partial<Formulario>) => void;
}) {
  const { formulario, tentou, mudar } = props;
  const erroDoDia = tentou === 'sim' && formulario.dia.trim() === '' ? 'Informe o dia.' : undefined;
  const erroDoValor =
    tentou === 'sim' && lerValor(formulario.valor) === null ? 'Informe um valor maior que zero.' : undefined;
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
        opcoes={props.visitas.map((nome) => ({ valor: nome, rotulo: nome }))}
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
      <Marcador
        rotulo="Foto do recibo anexada"
        checked={formulario.recibo === 'sim'}
        aoMudar={(marcado) => {
          mudar({ recibo: marcado ? 'sim' : 'nao' });
        }}
      />
    </>
  );
}

export function GavetaDeDespesa(props: {
  readonly visitas: ReadonlyArray<string>;
  readonly aoSalvar: (lancamento: LancamentoDeDespesa) => void;
  readonly aoFechar: () => void;
}) {
  const [formulario, setFormulario] = useState<Formulario>({
    tipo: 'Pedágio',
    visita: props.visitas[0] ?? '',
    dia: '',
    valor: '',
    recibo: 'nao',
  });
  const [tentou, setTentou] = useState<'sim' | 'nao'>('nao');
  const salvar = () => {
    setTentou('sim');
    const valor = lerValor(formulario.valor);
    if (valor === null || formulario.dia.trim() === '') return;
    props.aoSalvar({
      id: `novo-${formulario.dia}-${formulario.tipo}`,
      dia: formulario.dia,
      visita: formulario.visita,
      tipo: tipoEscolhido(formulario.tipo),
      detalhe: 'Lançado agora',
      km: 0,
      fotos: formulario.recibo === 'sim' ? 1 : 0,
      valor,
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
        tentou={tentou}
        mudar={(parte) => {
          setFormulario((atual) => ({ ...atual, ...parte }));
        }}
      />
    </Gaveta>
  );
}
