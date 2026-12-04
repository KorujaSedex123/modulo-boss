## Summary
Briefly describe what this PR changes or fixes.

## Foundry VTT v14 Checklist
- [ ] Pure ES Modules (`.mjs`), zero jQuery (`$`, `.find()`).
- [ ] Uses Foundry v14 namespaced APIs (`ApplicationV2`, `HandlebarsApplicationMixin`, `DialogV2`, `FilePicker.implementation`, `AudioHelper`).
- [ ] All CSS selectors remain strictly scoped under `.boss-encounter-*` or `#boss-encounter-*`.
- [ ] Localization keys updated in both `lang/en.json` and `lang/pt-BR.json` with 100% key parity.
- [ ] Respects `canvas.photosensitiveMode` for any visual/camera/shake effects.

## Verification
- [ ] `node --check` passed on all modified `.mjs` files.
- [ ] `node --test tests/*.test.mjs` passed with 0 failures.
- [ ] `node tools/package-release.mjs --dry-run` passed.
