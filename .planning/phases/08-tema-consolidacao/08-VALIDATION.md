---
phase: 8
slug: tema-consolidacao
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-11
---

# Phase 8 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest |
| **Config file** | `vitest.config.ts` (or embedded in `vite.config.ts`) |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run`
- **After every plan wave:** Run `npm run build && npm run lint && npx vitest run`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 08-01-01 | 01 | 1 | THME-01 | T-08-01 | N/A — CSS tokens | unit | `grep -c "oklch" src/index.css` > 20 | ❌ W0 | ⬜ pending |
| 08-01-02 | 01 | 1 | THME-01, THME-04 | T-08-02 | N/A — CSS tokens | unit | `grep "classList.toggle.*dark" src/lib/theme.ts` | ❌ W0 | ⬜ pending |
| 08-02-01 | 02 | 2 | THME-02, THME-03 | T-08-03 | N/A — file ops | unit | `test -f src/App.css && echo "FAIL: still exists" \|\| echo "PASS"` | ❌ W0 | ⬜ pending |
| 08-02-02 | 02 | 2 | INTG-01 | T-08-04 | N/A — file ops | unit | `test -f src/shared/styles/leaflet-protection.css && echo "PASS"` | ❌ W0 | ⬜ pending |
| 08-03-01 | 03 | 3 | INTG-01..05 | T-08-05 | N/A — build pass | build | `npm run build 2>&1` | N/A | ⬜ pending |
| 08-03-02 | 03 | 3 | INTG-01..05 | T-08-06 | N/A — lint pass | lint | `npm run lint 2>&1` | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Tests/unit/ existentes: `tests/unit/contrast.test.ts`, `tests/unit/logo.test.ts`, `tests/unit/useTheme.test.tsx`
- [ ] Tests/integration/ existentes: `tests/integration/theme-persistence.test.tsx`
- [ ] Tests/e2e/ existentes: `tests/e2e/theme-switching.spec.ts`

*Existing infrastructure covers all phase requirements. Theme tests from Phase 1 validate dark mode functionality across hex→OKLCH migration.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Dark mode visual correctness | THME-04 | Subjective color perception | 1. Toggle dark mode via switch. 2. Visit Dashboard, Pastos, Transferências. 3. Confirm fundo é `#080706` warm near-black, texto é `#fafafa`. 4. Confirmar cores OKLCH são visualmente idênticas ao hex original |
| Light mode visual correctness | THME-04 | Subjective color perception | 1. Toggle light mode. 2. Confirmar fundo branco, texto near-black. 3. Verificar sinal `--signal` (lime-chartreuse) visível |
| Mapa Leaflet renderiza | INTG-01 | Visual + interactive | 1. Navegar para `/pastos`. 2. Confirmar tiles carregam (OpenStreetMap). 3. Zoom e arraste funcionam sem distorção |
| PDF export funciona | INTG-03 | Download + visual | 1. Ir para Dashboard. 2. Clicar "Exportar PDF". 3. PDF baixa e abre sem erros |
| Excel export funciona | INTG-03 | Download + visual | 1. Ir para Dashboard. 2. Clicar "Exportar Excel". 3. Excel baixa e abre sem erros |
| PWA instalável | INTG-02 | Browser chrome | 1. Abrir app em Chrome. 2. Verificar ícone de instalação na barra de endereço. 3. Service Worker ativo (DevTools → Application → Service Workers) |
| Auth login/logout | INTG-05 | Interactive | 1. Fazer logout. 2. Login com credenciais. 3. Confirmar redirecionamento para Dashboard |
| Toggle tema mobile | THME-04 | Responsive | 1. Reduzir viewport < 768px. 2. BottomNav visível. 3. Toggle tema funciona |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
