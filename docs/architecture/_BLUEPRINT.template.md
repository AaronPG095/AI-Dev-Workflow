---
title: Blueprint: {{topic}}
status: active
{{versionLine}}
{{plannerModelLine}}
created: {{date}}
---
# Architecture Blueprint: {{topic}}

## Goal & Non-Goals

<Describe the problem, goals, and scope.>

## Architecture & Boundaries

<Describe the components, data flow, and ownership boundaries.>

```mermaid
flowchart LR
    A["Component"] --> B["Dependency"]
```

## Contracts & Invariants

- <Shared contract or invariant every slice must preserve.>

## PR Slice Breakdown

| Slice | Scope | Dependencies | Plan |
| --- | --- | --- | --- |
| A | <Vertical PR scope> | <Dependencies> | <Plan path> |

Scaffold each child plan with `node scripts/ticket.mjs new "<Slice>" --blueprint {{path}}`.

## Approval

> <Quote the user's approval here.>

## Living Updates & ADRs

<Link decisions and record any changes to boundaries or PR slices.>
