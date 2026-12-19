# KrasApp – afspraken voor Claude

## Versienummer (beta)
Het versienummer staat in `package.json` (`version`) en wordt getoond op het laadscherm
("Dit is een beta versie: x.y.z"). Gebruik `npm version <nieuw> --no-git-tag-version` om te verhogen.

Bij **elke push** verhoog je het versienummer:
- Geen aanwijzing van Martijn: laatste getal +1 (0.1.1 → 0.1.2).
- Medium release: middelste getal +1 en laatste terug naar 0 (0.1.5 → 0.2.0).
- Big release: eerste getal +1, rest naar 0 (0.2.3 → 1.0.0) **en vraag Martijn eerst wat de melding aan gebruikers moet zijn.**
