import type { DadosDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Fragment, useState } from 'react';
import { Cartao } from '../../cliente/index.ts';
import { decimal } from './formatar.ts';

type Sistemas = DadosDaDietaDaTelaDeNutricao['sistemas'];
type Sistema = Sistemas[number];
type Fase = Sistema['fases'][number];

function texto(valor: number) {
  return Number.isInteger(valor) ? String(valor) : decimal(valor, 1);
}

function campo(rotulo: string, valor: string, aoMudar: (valor: string) => void) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-medium text-foreground">
      {rotulo}
      <input
        value={valor}
        onChange={(evento) => {
          aoMudar(evento.target.value);
        }}
        className="h-11 border border-input bg-card px-3 text-sm font-normal lg:h-10"
      />
    </label>
  );
}

function faseVazia(ingredientes: ReadonlyArray<string>): Fase {
  return {
    nome: 'Nova fase',
    dias: 1,
    kgPorCabecaDia: 0,
    composicaoPct: Object.fromEntries(ingredientes.map((ingrediente) => [ingrediente, 0])),
  };
}

function sistemaVazio(quantidade: number): Sistema {
  return {
    id: `sistema-${String(quantidade + 1)}`,
    nome: 'Novo sistema',
    descricao: '',
    ingredientes: [],
    fases: [faseVazia([])],
    entradas: 0,
    origemDasEntradas: '',
    periodo: '',
    comprarAte: {},
  };
}

function alterarSistema(sistemas: Sistemas, id: string, mudanca: (sistema: Sistema) => Sistema): Sistemas {
  return sistemas.map((sistema) => (sistema.id === id ? mudanca(sistema) : sistema));
}

function alterarFase(fases: Sistema['fases'], indice: number, mudanca: (fase: Fase) => Fase): Sistema['fases'] {
  return fases.map((fase, posicao) => (posicao === indice ? mudanca(fase) : fase));
}

function CamposDoSistema(props: {
  readonly sistema: Sistema;
  readonly ingredientes: string;
  readonly aoMudar: (mudanca: (sistema: Sistema) => Sistema) => void;
  readonly aoTrocarIngredientes: (valor: string) => void;
}) {
  const { sistema } = props;
  const mudar = (campo_: 'nome' | 'descricao' | 'entradas' | 'periodo' | 'origemDasEntradas', valor: string) => {
    props.aoMudar((atual) => ({
      ...atual,
      [campo_]: campo_ === 'entradas' ? Number(valor) || 0 : valor,
    }));
  };
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {campo('Nome', sistema.nome, (valor) => {
        mudar('nome', valor);
      })}
      {campo('Descrição', sistema.descricao, (valor) => {
        mudar('descricao', valor);
      })}
      {campo('Entradas', String(sistema.entradas), (valor) => {
        mudar('entradas', valor);
      })}
      {campo('Período', sistema.periodo, (valor) => {
        mudar('periodo', valor);
      })}
      {campo('Origem das entradas', sistema.origemDasEntradas, (valor) => {
        mudar('origemDasEntradas', valor);
      })}
      {campo('Ingredientes (separados por vírgula)', props.ingredientes, props.aoTrocarIngredientes)}
    </div>
  );
}

function FasesDoSistema(props: {
  readonly sistema: Sistema;
  readonly aoMudar: (mudanca: (sistema: Sistema) => Sistema) => void;
}) {
  const { sistema } = props;
  const mudarFase = (indice: number, mudanca: (fase: Fase) => Fase) => {
    props.aoMudar((atual) => ({ ...atual, fases: alterarFase(atual.fases, indice, mudanca) }));
  };
  return (
    <div className="flex flex-col gap-2">
      {sistema.fases.map((fase, indice) => (
        <div key={`${sistema.id}-${String(indice)}`} className="border border-border p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {campo('Fase', fase.nome, (valor) => {
              mudarFase(indice, (atual) => ({ ...atual, nome: valor }));
            })}
            {campo('Dias', String(fase.dias), (valor) => {
              mudarFase(indice, (atual) => ({ ...atual, dias: Number(valor) || 0 }));
            })}
            {campo('kg/cab/dia', texto(fase.kgPorCabecaDia), (valor) => {
              mudarFase(indice, (atual) => ({ ...atual, kgPorCabecaDia: Number(valor.replace(',', '.')) || 0 }));
            })}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {sistema.ingredientes.map((ingrediente) => (
              <Fragment key={ingrediente}>
                {campo(`${ingrediente} · %`, texto(fase.composicaoPct[ingrediente] ?? 0), (valor) => {
                  mudarFase(indice, (atual) => ({
                    ...atual,
                    composicaoPct: { ...atual.composicaoPct, [ingrediente]: Number(valor.replace(',', '.')) || 0 },
                  }));
                })}
              </Fragment>
            ))}
          </div>
        </div>
      ))}
      <div>
        <Botao
          variante="secundario"
          onClick={() => {
            props.aoMudar((atual) => ({ ...atual, fases: [...atual.fases, faseVazia(atual.ingredientes)] }));
          }}
        >
          + Fase
        </Botao>
      </div>
    </div>
  );
}

function SistemaEditavel(props: {
  readonly sistema: Sistema;
  readonly aoMudar: (mudanca: (sistema: Sistema) => Sistema) => void;
  readonly aoRemover: () => void;
}) {
  const { sistema } = props;
  const [ingredientes, setIngredientes] = useState(sistema.ingredientes.join(', '));
  const trocarIngredientes = (valor: string) => {
    setIngredientes(valor);
    const nomes = valor
      .split(',')
      .map((nome) => nome.trim())
      .filter((nome) => nome !== '');
    props.aoMudar((atual) => ({
      ...atual,
      ingredientes: nomes,
      fases: atual.fases.map((fase) => ({
        ...fase,
        composicaoPct: Object.fromEntries(nomes.map((nome) => [nome, fase.composicaoPct[nome] ?? 0])),
      })),
    }));
  };
  return (
    <Cartao
      titulo={sistema.nome}
      acao={
        <Botao variante="texto" onClick={props.aoRemover}>
          Remover sistema
        </Botao>
      }
    >
      <CamposDoSistema
        sistema={sistema}
        ingredientes={ingredientes}
        aoMudar={props.aoMudar}
        aoTrocarIngredientes={trocarIngredientes}
      />
      <FasesDoSistema sistema={sistema} aoMudar={props.aoMudar} />
    </Cartao>
  );
}

export function EditorDaDieta(props: {
  readonly sistemas: Sistemas;
  readonly salvando: 'sim' | 'nao';
  readonly erro: string | null;
  readonly aoSalvar: (sistemas: Sistemas) => void;
}) {
  const [sistemas, setSistemas] = useState<Sistemas>(props.sistemas);
  return (
    <div className="flex flex-col gap-4">
      {sistemas.length === 0 ? (
        <Cartao>
          <h3 className="font-display text-2xl leading-[30px] font-semibold text-foreground">
            Nenhum sistema cadastrado
          </h3>
          <p className="text-sm leading-5 text-muted-foreground">
            Crie o sistema de terminação para planejar as fases e a compra de insumos.
          </p>
        </Cartao>
      ) : null}
      {sistemas.map((sistema) => (
        <SistemaEditavel
          key={sistema.id}
          sistema={sistema}
          aoMudar={(mudanca) => {
            setSistemas((atuais) => alterarSistema(atuais, sistema.id, mudanca));
          }}
          aoRemover={() => {
            setSistemas((atuais) => atuais.filter((atual) => atual.id !== sistema.id));
          }}
        />
      ))}
      {props.erro === null ? null : (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
          {props.erro}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Botao
          variante="secundario"
          onClick={() => {
            setSistemas((atuais) => [...atuais, sistemaVazio(atuais.length)]);
          }}
        >
          + Sistema
        </Botao>
        <Botao
          disabled={props.salvando === 'sim'}
          onClick={() => {
            props.aoSalvar(sistemas);
          }}
        >
          {props.salvando === 'sim' ? 'Salvando…' : 'Salvar dieta'}
        </Botao>
      </div>
    </div>
  );
}
