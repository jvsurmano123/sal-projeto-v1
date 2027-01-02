import { podeEscreverORelatorio, podeIrNoRelatorio, TITULOS_DO_RELATORIO } from '@central/dominio';
import { useEffect } from 'react';
import { useCasosDeUso } from '../../../../app/ProvedorDeCasosDeUso';
import { textoDaFalha, Vazio } from '../../../comum';
import { portasDoRelatorio, type PortasDoRelatorio } from '../../dados/portasDoRelatorio.ts';
import { useEdicaoDoRelatorio } from '../../dados/useEdicaoDoRelatorio.ts';
import type { VisitaAberta, VisitaComRelatorio } from '../../dados/useVisitaAberta.ts';
import { RespostasQueSobraram } from '../RespostasQueSobraram.tsx';
import { AcoesNoRelatorio } from './AcoesNoRelatorio.tsx';
import { CartaoDaEntrega } from './CartaoDaEntrega.tsx';
import { FotosDoItem } from './FotosDoItem.tsx';
import { LinhaDoQueVimos } from './LinhaDoQueVimos.tsx';
import { ResumoParaOCliente } from './ResumoParaOCliente.tsx';

type Props = {
  readonly aberta: VisitaComRelatorio;
  readonly fazenda: string;
  readonly reler: () => Promise<VisitaAberta>;
};

function DocumentoDaVisita(props: Props & { readonly portas: PortasDoRelatorio }) {
  const { aberta } = props;
  const { visita, usuario } = aberta;
  const edicao = useEdicaoDoRelatorio(props);
  const { montado, fotos, falhaDaFoto } = edicao;
  const { abrir } = fotos;
  const { fotos: daVisita } = aberta.lido.fontes;
  useEffect(() => {
    void abrir(daVisita.filter(podeIrNoRelatorio));
  }, [abrir, daVisita]);
  const escrita = podeEscreverORelatorio(usuario, visita).ok ? 'pode' : 'so_le';
  const levar = (texto: string) => {
    edicao.escrever([montado.resumo.texto.trimEnd(), texto].filter((parte) => parte !== '').join('\n'));
  };
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        <RespostasQueSobraram
          aberta={aberta}
          aoLevar={escrita === 'pode' && edicao.envio.tipo !== 'mudou' ? levar : undefined}
        />
        <article aria-label="Relatório da visita" className="min-w-0 border border-border bg-card">
          <ResumoParaOCliente edicao={edicao} observacoes={visita.relatorio} escrita={escrita} />
          <section aria-label={TITULOS_DO_RELATORIO.vimos} className="border-t border-border p-4">
            <h2 className="pb-2 font-body text-titulo-3 font-semibold">{TITULOS_DO_RELATORIO.vimos}</h2>
            {montado.vimos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum item do roteiro foi respondido.</p>
            ) : null}
            {falhaDaFoto === null ? null : (
              <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm">
                {`A escolha da foto não foi salva. ${textoDaFalha(falhaDaFoto)}`}
              </p>
            )}
            <ul>
              {montado.vimos.map((item) => (
                <LinhaDoQueVimos key={item.chave} item={item}>
                  <FotosDoItem item={item} edicao={edicao} escrita={escrita} />
                </LinhaDoQueVimos>
              ))}
            </ul>
          </section>
          <AcoesNoRelatorio montado={montado} />
        </article>
      </div>
      <CartaoDaEntrega {...props} edicao={edicao} />
    </div>
  );
}

export function RelatorioMontadoDaVisita(props: Props) {
  const { gestao } = useCasosDeUso();
  const portas = portasDoRelatorio(gestao);
  if (portas === null) return <Vazio titulo="Relatório indisponível">Atualize a Central para abrir esta parte.</Vazio>;
  return <DocumentoDaVisita {...props} portas={portas} />;
}
