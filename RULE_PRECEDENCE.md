# RULE PRECEDENCE

When rules conflict, evaluate in this order:

1. Contraindications (hard blocks) override everything.
2. Post-treatment recovery / healing-only states override routine-building.
3. Time spacing / cooldown violations override scheduling.
4. Ingredient incompatibilities override routine composition.
5. Ordering and frequency rules apply after safety gates pass.
6. Education-only rules never override safety gates.

If two hard blocks apply, return the most safety-critical message (contraindications > recovery > spacing > incompatibility).
