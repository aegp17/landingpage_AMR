# Ontologías

Interactive implementation of Ricardo José Dos Santos Guillén's doctoral thesis, "Estrategias basadas en la técnica de datos enlazados para la generación de conocimiento en ambientes inteligentes" (Universidad de Los Andes, Mérida, 2025). Unlisted: it is not linked from the landing page and asks search engines not to index it.

- **Published at:** `https://agentic-amr.com/d5409217-09ac-4072-a7ef-46da8ac66da1/` (the folder name is set in `.github/workflows/deploy.yml`).
- **Implementation only:** the thesis document is not part of this repository and must not be added.
- **Front end only:** plain HTML, CSS and ES modules, no build step and no dependencies. Page text is in Spanish.

## Scenes

| Hash | Part of the thesis | Engine |
|---|---|---|
| `#ciudad` | MiSCi with the linked data layer (3.1) | `core/misci.js`, `core/triples.js` |
| `#recomendador` | Hybrid recommender system (4) | `core/hrs.js`, `core/rm3.js` |
| `#aprendizaje` | Meta-learning architecture (5) | `core/metalearning.js`, `core/ml.js`, `core/vae.js` |
| `#ontologias` | Ontology generator, AOGS (3.2) | `core/aogs.js` |

## Commands

Run from `apps/ontologias`:

```
npm start
npm test
```

## Data

- DBpedia diseases and symptoms, queried on 17 December 2026 (CC BY-SA).
- CODO v1.3 (CC BY 4.0), IDO-COVID-19 (CC BY 3.0), SAREF and SAREF4ENER (ETSI).
- Coffee, air quality and vital signs are simulated: the original data is not published. The page says so and shows the thesis value next to each measured one.
