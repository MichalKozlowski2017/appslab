# __TITLE__

Gra AppsLab. Kod gry jest w `src/`, a wspólne rzeczy w `packages/`.
Zapis gry zaczyna się w `src/sim/save.ts`; `clock.test.ts` pilnuje, żeby cofnięcie zegara nie zostawiało dat z przyszłości.

```sh
pnpm --filter @appslab-game/__SLUG__ dev   # przeglądarka
pnpm shot games/__SLUG__                       # zrzuty z telefonu (Playwright)
pnpm --filter @appslab-game/__SLUG__ ios    # Xcode
pnpm --filter @appslab-game/__SLUG__ android
```
