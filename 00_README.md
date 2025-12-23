# Skincare Decision Engine (SDE) v1.0.0

This package contains the **brand-neutral** Skincare Decision Engine (SDE): a rule-based safety gating system for skincare routines and at-home treatment workflows.
**Hard safety gates are always on** in this release.

## What SDE is
- A deterministic rules engine expressed as CSV tables
- A safety-first system that enforces contraindications, cooldowns, treatment spacing, and incompatibilities
- UI-agnostic (usable in Glide, web apps, or APIs)

## What SDE is not
- Medical advice
- Diagnosis or disease treatment
- A substitute for clinician guidance

## File map
- `Core_Logic/` – primary enforcement tables
- `Compatibility/` – ingredient-family tags, incompatibilities, and auto-tag rules
- `Reference/` – timing, dilution, spacing, contraindication references
- `User_Outputs/` – warnings, education, and user acknowledgement language
- `Governance/` – versioning, rule precedence, and change control

## Integration concept (high level)
1. Normalize product inventory into ingredient-family tags (via `Compatibility/` tables)
2. Build a routine
3. Evaluate routine + user state against `Core_Logic/SDE_Formal_Rules_v1.csv`
4. If any **HARD BLOCK** triggers, disallow the action and return a user-safe message

Released: 2025-12-22
