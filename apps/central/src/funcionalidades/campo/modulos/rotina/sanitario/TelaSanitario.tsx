import { sanitarioDoMes, type SanitarioDoLote } from '@central/dominio';
import { Syringe } from 'lucide-react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { numero } from '../../../componentes/formatos.ts';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { diaEMes } from '../compartilhado/dia.ts';
import { nomeDoMes } from '../compartilhado/mes.ts';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { RodapeDaRotina } from '../compartilhado/RodapeDaRotina.tsx';
import { CartaoAberto, CartaoConcluido, CartaoRecolhido } from './CartoesDoSanitario.tsx';
import { chaveDoSanitario, useBaixaSanitaria } from './useBaixaSanitaria.ts';

export const prancheta = 'T-560' as const;

type PropsDaLista = {
  readonly linhas: ReadonlyArray<SanitarioDoLote>;
  readonly baixa: ReturnType<typeof useBaixaSanitaria>;
  readonly hoje: string;
  readonly produtoDe: (produtoId: string) => string;
};

function ListaDoSanitario({ linhas, baixa, hoje, produtoDe }: PropsDaLista) {
  return (
    <ul aria-label="Aplicações do mês" className="flex flex-col gap-2.5">
      {linhas.map((linha) => {
        const chave = chaveDoSanitario(linha);
        const produto = produtoDe(linha.item.produtoId);
        if (linha.faltam === 0) return <CartaoConcluido key={chave} linha={linha} produto={produto} />;
        if (baixa.aberta === undefined || chaveDoSanitario(baixa.aberta) !== chave)
          return (
            <CartaoRecolhido
              key={chave}
              linha={linha}
              produto={produto}
              aoAbrir={() => {
                baixa.escolher(chave);
              }}
            />
          );
        return (
          <CartaoAberto
            key={chave}
            linha={linha}
            produto={produto}
            texto={baixa.texto}
            cabecas={baixa.cabecas}
            dia={diaEMes(hoje)}
            aoDigitar={baixa.digitar}
          />
        );
      })}
    </ul>
  );
}

export function TelaSanitario() {
  const { campo, retiroId } = useFazendaNoCampo();
  const pastosDoRetiro = campo.foto.pastos.filter((pasto) => retiroId === null || pasto.retiroId === retiroId);
  const linhas = sanitarioDoMes(campo.foto, campo.hoje).filter(
    ({ lote }) => retiroId === null || lote.pastoId === null || pastosDoRetiro.some(({ id }) => id === lote.pastoId),
  );
  const baixa = useBaixaSanitaria(linhas);
  const completos = linhas.filter(({ faltam }) => faltam === 0).length;
  const retiro = campo.foto.retiros.find(({ id }) => id === retiroId)?.nome;
  const resumo = `${String(completos)} de ${String(linhas.length)} lotes completos`;
  const produtoDe = (produtoId: string) => campo.foto.insumos.find(({ id }) => id === produtoId)?.nome ?? 'Produto';

  return (
    <TelaDoCampo
      titulo={`Sanitário de ${nomeDoMes(campo.hoje)}`}
      subtitulo={retiro === undefined ? resumo : `${retiro} · ${resumo}`}
      rodape={
        <RodapeDaRotina
          tela="sanitario"
          rotulo={`Salvar · ${numero(baixa.cabecas ?? 0)} cab`}
          confirmacao="Baixa salva"
          estado={baixa.estado}
          oQueFalta={baixa.oQueFalta}
          aoSalvar={baixa.salvar}
        />
      }
    >
      {linhas.length === 0 ? (
        <EstadoDoCampo icone={Syringe} titulo="Nada previsto neste mês">
          O calendário sanitário não tem aplicação pendente para os lotes deste retiro.
        </EstadoDoCampo>
      ) : (
        <ListaDoSanitario linhas={linhas} baixa={baixa} hoje={campo.hoje} produtoDe={produtoDe} />
      )}
      <AvisoDeErro estado={baixa.estado} />
    </TelaDoCampo>
  );
}
