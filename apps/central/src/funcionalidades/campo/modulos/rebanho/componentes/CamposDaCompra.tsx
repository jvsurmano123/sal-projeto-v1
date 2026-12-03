import type { PacoteDoCampo } from '@central/dominio';
import { categoriasDaCompra, type ValoresDaCompra } from '../regrasDaCompra.ts';
import { CampoDeCabecas } from './CampoDeCabecas.tsx';
import { CampoDeSelecao } from '../../../componentes/CampoDeSelecao.tsx';
import { DiaDoFato } from './DiaDoFato.tsx';
import { NumeroDoCampo } from '../../../componentes/NumeroDoCampo.tsx';
import { TextoDoCampo } from './TextoDoCampo.tsx';

export type PropsCamposDaCompra = {
  readonly foto: PacoteDoCampo;
  readonly valores: ValoresDaCompra;
  readonly mudar: (mudanca: Partial<ValoresDaCompra>) => void;
};

export function CamposDoDestinoDaCompra({ foto, valores, mudar }: PropsCamposDaCompra) {
  const lotesDoPasto = foto.lotes.filter((lote) => lote.ativo && lote.pastoId === valores.pastoId);
  return (
    <>
      <div className="flex gap-2">
        <CampoDeSelecao
          className="min-w-0 flex-1"
          rotulo="Pasto de destino"
          valor={valores.pastoId}
          aoMudar={(pastoId) => {
            mudar({ pastoId, juntarId: '' });
          }}
          vazio="Escolha"
          opcoes={foto.pastos.map((pasto) => ({ valor: pasto.id, rotulo: pasto.nome }))}
        />
        <div className="min-w-0 flex-1">
          <DiaDoFato />
        </div>
      </div>
      <CampoDeSelecao
        rotulo="Juntar com lote do pasto"
        valor={valores.juntarId}
        aoMudar={(juntarId) => {
          mudar({ juntarId });
        }}
        vazio="Criar lote novo"
        opcoes={lotesDoPasto.map((lote) => ({ valor: lote.id, rotulo: lote.nome }))}
      />
      {valores.juntarId === '' ? (
        <TextoDoCampo
          rotulo="Nome do lote novo"
          valor={valores.novoNome}
          aoMudar={(novoNome) => {
            mudar({ novoNome });
          }}
        />
      ) : null}
    </>
  );
}

export function CamposDosAnimaisComprados({ foto, valores, mudar }: PropsCamposDaCompra) {
  return (
    <>
      <CampoDeSelecao
        rotulo="Categoria"
        valor={valores.categoriaId}
        aoMudar={(categoriaId) => {
          mudar({ categoriaId });
        }}
        vazio="Escolha"
        opcoes={categoriasDaCompra(foto).map((item) => ({ valor: item.id, rotulo: item.nome }))}
      />
      <CampoDeSelecao
        rotulo="Raça"
        valor={valores.racaId}
        aoMudar={(racaId) => {
          mudar({ racaId });
        }}
        vazio="Não informar"
        opcoes={foto.racas.map((item) => ({ valor: item.id, rotulo: item.nome }))}
      />
      <CampoDeCabecas
        rotulo="Quantos chegaram"
        valor={valores.quantidade}
        aoMudar={(quantidade) => {
          mudar({ quantidade });
        }}
      />
      <NumeroDoCampo
        rotulo="Idade média"
        unidade="meses"
        inputMode="numeric"
        valor={valores.idade}
        aoMudar={(idade) => {
          mudar({ idade });
        }}
      />
      <NumeroDoCampo
        rotulo="Peso médio na compra (opcional)"
        unidade="kg"
        placeholder="sem pesagem"
        valor={valores.peso}
        aoMudar={(peso) => {
          mudar({ peso });
        }}
      />
      <TextoDoCampo
        rotulo="GTA (opcional)"
        valor={valores.gta}
        aoMudar={(gta) => {
          mudar({ gta });
        }}
      />
    </>
  );
}
