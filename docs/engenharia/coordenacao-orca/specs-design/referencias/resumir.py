"""Resume uma extração do dembrandt num markdown curto para os agentes de design."""
import json
import re
import sys
from collections import Counter

nome, caminho, destino = sys.argv[1], sys.argv[2], sys.argv[3]
bruto = open(caminho, encoding="utf-8").read()
d = json.loads(bruto)["result"]

linhas = [f"# Referência: {nome} ({d.get('url')})", ""]

# Paleta real por frequência de uso
cores = Counter(c.upper() for c in re.findall(r"#[0-9A-Fa-f]{6}\b", bruto))
linhas.append("## Paleta mais usada (hex: ocorrências)")
linhas.append(", ".join(f"`{c}` {n}" for c, n in cores.most_common(24)))
linhas.append("")

sem = d.get("colors", {}).get("semantic") or {}
if sem:
    linhas.append("## Papéis semânticos detectados")
    for k, v in list(sem.items())[:20]:
        linhas.append(f"- {k}: {v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)[:120]}")
    linhas.append("")

cssv = d.get("colors", {}).get("cssVariables") or {}
if isinstance(cssv, dict) and cssv:
    linhas.append("## Variáveis CSS de cor (amostra)")
    for k, v in list(cssv.items())[:40]:
        linhas.append(f"- `{k}`: {v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)[:100]}")
    linhas.append("")

estilos = d.get("typography", {}).get("styles") or []
linhas.append("## Tipografia (contexto · família · tamanho · peso · altura · tracking)")
vistos = set()
for e in estilos:
    chave = (e.get("family"), e.get("size"), e.get("weight"))
    if chave in vistos:
        continue
    vistos.add(chave)
    linhas.append(
        f"- {e.get('context', '')} · {e.get('family')} · {e.get('size')} · {e.get('weight')} · "
        f"{e.get('lineHeight')} · {e.get('letterSpacing')}"
    )
    if len(vistos) >= 30:
        break
linhas.append("")

linhas.append("## Espaçamento")
linhas.append(json.dumps(d.get("spacing"), ensure_ascii=False)[:600])
linhas.append("")
linhas.append("## Raios de borda")
linhas.append(json.dumps(d.get("borderRadius"), ensure_ascii=False)[:600])
linhas.append("")
linhas.append("## Bordas")
linhas.append(json.dumps(d.get("borders"), ensure_ascii=False)[:600])
linhas.append("")
linhas.append("## Sombras")
for s in (d.get("shadows") or [])[:10]:
    linhas.append(f"- {json.dumps(s, ensure_ascii=False)[:220]}")
linhas.append("")

comp = d.get("components") or {}
for tipo in ("buttons", "inputs", "badges"):
    itens = comp.get(tipo) or []
    if itens:
        linhas.append(f"## Componentes: {tipo} (amostra)")
        if isinstance(itens, dict):
            itens = list(itens.values())
        for it in list(itens)[:6]:
            linhas.append(f"- {json.dumps(it, ensure_ascii=False)[:400]}")
        linhas.append("")

linhas.append("## Ícones e frameworks")
linhas.append(json.dumps({"iconSystem": d.get("iconSystem"), "frameworks": d.get("frameworks")}, ensure_ascii=False)[:500])

open(destino, "w", encoding="utf-8").write("\n".join(linhas))
print(destino, len("\n".join(linhas)))
