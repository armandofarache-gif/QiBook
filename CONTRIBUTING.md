# Contributing

Thanks for contributing to QiBook. This guide covers local conventions.

## Language policy

- **Code, identifiers, comments, docs, commit messages:** English.
- **User-facing text:** Hebrew by default, stored in localization files
  (`packages/localization`). Never hardcode user-facing strings in components.

## Prerequisites

- Node.js `>= 20` (`nvm use`), npm `>= 10`, Docker.

## Setup

```bash
npm install
cp .env.example .env
docker compose up -d postgres redis
```

## Branching & commits

- Branch from `main`: `feature/<short-name>`, `fix/<short-name>`, etc.
- Use clear, imperative commit messages (Conventional Commits encouraged):
  `feat(api): add health readiness probe`.

## Before opening a PR

```bash
npm run format
npm run lint
npm run test
npm run build
```

## Definition of Done (per feature, spec §40)

Implementation complete · tests exist · server-side permissions verified ·
errors handled · safe logging · accessibility implemented · translations
included · docs updated · RTL tested · no secrets in source · no real personal
data in tests · API documented · acceptance criteria pass · security checks pass ·
provider-failure behavior tested.

## Security

Do not commit secrets. Report vulnerabilities privately (see [SECURITY.md](SECURITY.md)).
Do not disable security checks (e.g. lint/hooks) to force a merge.
