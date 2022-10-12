# ADR 001 — Monorepo Structure

**Date:** 2021-08-15  
**Status:** Accepted  
**Author:** Kira Halvorsen

## Context

The Conduit platform requires multiple interconnected packages: a domain model, queue abstractions, scheduling, worker management, analytics, and a frontend. We needed to decide how to manage these as either separate repositories or a monorepo.

## Decision

We adopted a **monorepo structure using npm workspaces** with a single `tsconfig.base.json` shared across all packages.

We considered:
- **Yarn workspaces**: More mature hoisting, but adds Yarn as a required tool
- **Lerna**: Powerful versioning, but complex setup for our scale
- **npm workspaces (chosen)**: Built into npm 7+, simpler, sufficient for our needs

The monorepo lives at the root `conduit/` directory with two top-level namespaces:
- `apps/` — deployable applications (API, web)
- `packages/` — shared libraries

All packages use the `@conduit/` npm scope. TypeScript paths are resolved via `tsconfig.base.json` `paths` config.

## Consequences

**Positive:**
- Single `npm install` at the root sets up all packages
- Shared TypeScript config means consistent compiler settings
- Easy cross-package imports with `@conduit/domain`, `@conduit/queue`, etc.
- CI can test all packages in one pipeline

**Negative:**
- Large `node_modules` at root (hoisted)
- All packages share the same TypeScript version
- New engineers need to understand workspace symlinks

## Notes

The legacy `scheduler-v1` under `legacy/` is intentionally excluded from the workspace to avoid polluting the main build.
