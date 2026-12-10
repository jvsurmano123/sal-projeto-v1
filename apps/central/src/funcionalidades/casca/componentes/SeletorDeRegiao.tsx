import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { usePapeisDaSessao } from '../../acesso';
import { Escolha, useLeitura } from '../../comum';
import { TODAS_AS_REGIOES, useRegiaoDaDiretoria } from '../regiaoDaDiretoria.tsx';

export function SeletorDeRegiao() {
  const papeis = usePapeisDaSessao();
  const daDiretoria = papeis.includes('diretoria') || papeis.includes('diretoria_tecnica');
  return daDiretoria ? <EscolhaDaRegiao /> : null;
}

function EscolhaDaRegiao() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.gestao.lerRegioes);
  const { regiaoId, escolher } = useRegiaoDaDiretoria();
  const regioes = leitura.situacao.tipo === 'pronta' ? leitura.situacao.valor : [];
  const opcoes = [
    { valor: TODAS_AS_REGIOES, rotulo: 'Todas as regiões' },
    ...regioes.map(({ id, nome }) => ({ valor: id, rotulo: nome })),
  ];
  return (
    <div className="border-b border-border px-5 py-3">
      <Escolha
        rotulo="Região"
        valor={regiaoId ?? TODAS_AS_REGIOES}
        opcoes={opcoes}
        aoMudar={(valor) => {
          escolher(valor === TODAS_AS_REGIOES ? null : valor);
        }}
      />
    </div>
  );
}
