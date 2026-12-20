---
name: implementation-plan
description: Plan to make cutter-rpg complete: localStorage persistence (single-player worlds + per-server), render.yaml, bug fixes, polish, more content, pause menu, game over.
metadata:
  type: project
  phases:
    - server.js: per-room player data handling + robustness
    - scripts.js: save/load system keyed by world seed & server room
    - scripts.js: auto-save + beforeunload + load on create/load/join
    - scripts.js: pause menu, game over screen, return-to-menu
    - scripts.js: polish (better menu, HUD, notifications, fixes)
    - render.yaml: Render deployment config
    - test: run server, open game, verify save/load works
---
