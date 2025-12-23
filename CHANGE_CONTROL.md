# CHANGE CONTROL

- This package is released as a frozen artifact. Any change to core tables requires a new version.
- Brand-specific catalogs or UI copy must live outside this package as a separate configuration layer.
- Hard safety gates must not be disabled or bypassed in v1.x releases.
- Additive changes that do not break schemas may be released as v1.0.x or v1.1.x.
- Schema changes (renaming/removing columns, changing meanings) require v2.0.0.
