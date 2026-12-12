import { FUSOS_DO_BRASIL, type FusoDoBrasil } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { CAMINHO_DA_CARTEIRA, LinkComoBotao } from '../../casca';
import { Entrada, Escolha } from '../../comum';
import type { CadastroDeClientes, DocumentoJaCadastrado } from '../tipos.ts';

export type FazendaDoRascunho = { readonly nome: string; readonly frequencia: string; readonly fuso: FusoDoBrasil };

const ROTULO_DO_FUSO: Readonly<Record<FusoDoBrasil, string>> = {
  'America/Noronha': 'Fernando de Noronha (UTC−2)',
  'America/Belem': 'Pará e Amapá · Belém (UTC−3)',
  'America/Fortaleza': 'Ceará, RN, PB e PI · Fortaleza (UTC−3)',
  'America/Recife': 'Pernambuco · Recife (UTC−3)',
  'America/Araguaina': 'Tocantins · Araguaína (UTC−3)',
  'America/Maceio': 'Alagoas e Sergipe · Maceió (UTC−3)',
  'America/Bahia': 'Bahia · Salvador (UTC−3)',
  'America/Sao_Paulo': 'Brasília, Sudeste, Sul, GO e DF (UTC−3)',
  'America/Campo_Grande': 'Mato Grosso do Sul · Campo Grande (UTC−4)',
  'America/Cuiaba': 'Mato Grosso · Cuiabá (UTC−4)',
  'America/Santarem': 'Oeste do Pará · Santarém (UTC−3)',
  'America/Porto_Velho': 'Rondônia · Porto Velho (UTC−4)',
  'America/Boa_Vista': 'Roraima · Boa Vista (UTC−4)',
  'America/Manaus': 'Amazonas · Manaus (UTC−4)',
  'America/Eirunepe': 'Oeste do Amazonas · Eirunepé (UTC−5)',
  'America/Rio_Branco': 'Acre · Rio Branco (UTC−5)',
};

const OPCOES_DE_FUSO = FUSOS_DO_BRASIL.map((fuso) => ({ valor: fuso, rotulo: ROTULO_DO_FUSO[fuso] }));

function fusoEscolhido(valor: string): FusoDoBrasil {
  return FUSOS_DO_BRASIL.find((fuso) => fuso === valor) ?? 'America/Cuiaba';
}

export type RascunhoDeCliente = {
  readonly tipo: 'pf' | 'empresa';
  readonly documento: string;
  readonly nome: string;
  readonly socios: ReadonlyArray<string>;
  readonly fazendas: ReadonlyArray<FazendaDoRascunho>;
};

export type MudarRascunho = (parte: Partial<RascunhoDeCliente>) => void;

const TIPOS = [
  { valor: 'empresa', rotulo: 'Empresa (CNPJ)' },
  { valor: 'pf', rotulo: 'Pessoa física (CPF)' },
];

export function rotuloDoDocumento(tipo: RascunhoDeCliente['tipo']) {
  return tipo === 'pf' ? 'CPF' : 'CNPJ';
}

export function achouDuplicado(cadastro: CadastroDeClientes, documento: string): DocumentoJaCadastrado | undefined {
  const digitos = documento.replace(/\D/g, '');
  if (digitos === '') return undefined;
  return cadastro.jaCadastrados.find((existente) => existente.documento === digitos);
}

export function EtapaDoProdutor(props: {
  readonly rascunho: RascunhoDeCliente;
  readonly mudar: MudarRascunho;
  readonly duplicado: DocumentoJaCadastrado | undefined;
}) {
  const { rascunho, duplicado } = props;
  const rotulo = rotuloDoDocumento(rascunho.tipo);
  return (
    <div className="flex max-w-[560px] flex-col gap-4">
      <Escolha
        rotulo="Tipo de produtor"
        valor={rascunho.tipo}
        opcoes={TIPOS}
        aoMudar={(valor) => {
          props.mudar({ tipo: valor === 'pf' ? 'pf' : 'empresa' });
        }}
      />
      <Entrada
        rotulo={rotulo}
        valor={rascunho.documento}
        aoMudar={(documento) => {
          props.mudar({ documento });
        }}
      />
      <Entrada
        rotulo="Nome ou razão social"
        valor={rascunho.nome}
        aoMudar={(nome) => {
          props.mudar({ nome });
        }}
      />
      {duplicado === undefined ? null : (
        <div
          role="alert"
          className="flex flex-col gap-2 border-l-3 border-destructive bg-status-danger-soft p-3 text-sm"
        >
          <p className="font-semibold">Já existe um cliente com este {rotulo}.</p>
          <p>
            {duplicado.cliente} · consultor {duplicado.consultor}. Não dá para criar de novo.
          </p>
          <div>
            <LinkComoBotao para={CAMINHO_DA_CARTEIRA}>Abrir a carteira</LinkComoBotao>
          </div>
        </div>
      )}
    </div>
  );
}

export function EtapaDosSocios(props: { readonly rascunho: RascunhoDeCliente; readonly mudar: MudarRascunho }) {
  const [nome, setNome] = useState('');
  const { rascunho } = props;
  if (rascunho.tipo === 'pf') return <p className="text-sm text-muted-foreground">Pessoa física não tem sócios.</p>;
  return (
    <div className="flex max-w-[560px] flex-col gap-3">
      <ul className="flex flex-col gap-1 text-sm">
        {rascunho.socios.map((socio) => (
          <li key={socio}>{socio}</li>
        ))}
      </ul>
      <Entrada rotulo="Nome do sócio" valor={nome} aoMudar={setNome} />
      <div>
        <Botao
          variante="secundario"
          disabled={nome.trim() === ''}
          onClick={() => {
            props.mudar({ socios: [...rascunho.socios, nome.trim()] });
            setNome('');
          }}
        >
          Adicionar sócio
        </Botao>
      </div>
    </div>
  );
}

export function EtapaDasFazendas(props: {
  readonly rascunho: RascunhoDeCliente;
  readonly cadastro: CadastroDeClientes;
  readonly mudar: MudarRascunho;
}) {
  const [nome, setNome] = useState('');
  const [frequencia, setFrequencia] = useState(props.cadastro.frequencias[0]?.valor ?? '');
  const [fuso, setFuso] = useState<FusoDoBrasil>('America/Cuiaba');
  return (
    <div className="flex max-w-[560px] flex-col gap-3">
      <ul className="flex flex-col gap-1 text-sm">
        {props.rascunho.fazendas.map((fazenda) => (
          <li key={fazenda.nome}>
            {fazenda.nome} · visita {fazenda.frequencia} · fuso {ROTULO_DO_FUSO[fazenda.fuso]}
          </li>
        ))}
      </ul>
      <Entrada rotulo="Nome da fazenda" valor={nome} aoMudar={setNome} />
      <Escolha
        rotulo="Frequência contratada"
        valor={frequencia}
        opcoes={props.cadastro.frequencias}
        aoMudar={setFrequencia}
      />
      <Escolha
        rotulo="Fuso da fazenda"
        valor={fuso}
        opcoes={OPCOES_DE_FUSO}
        aoMudar={(valor) => {
          setFuso(fusoEscolhido(valor));
        }}
      />
      <div>
        <Botao
          variante="secundario"
          disabled={nome.trim() === ''}
          onClick={() => {
            props.mudar({ fazendas: [...props.rascunho.fazendas, { nome: nome.trim(), frequencia, fuso }] });
            setNome('');
          }}
        >
          Adicionar fazenda
        </Botao>
      </div>
    </div>
  );
}
