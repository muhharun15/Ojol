# Ojol Rush 3D

**Play in your browser:** https://muhharun15.github.io/Ojol/

A mobile-first 3D moto-taxi game built with Three.js. You ride through a
small Indonesian city, take orders from an in-game phone, pick up passengers
and packages, and deliver them before the timer runs out — earning fares,
building your rating, and upgrading your bike.

## What's in the game

- Manual riding: joystick steering, gas/brake/boost, traffic and pedestrians
- Order loop: phone UI orders, pickup, delivery, fare + bonus calculation
- Living city: day cycle, rain, warung (food stall), order post, parking and
  rain shelter at your base
- Progression: earned bike upgrades, rank, daily streaks and hotspot rushes
- Bilingual UI (Bahasa Indonesia / English), installable as a PWA

## Tech

- Three.js (r187), vanilla JavaScript, single-page build served by GitHub Pages
- Designed and tuned for low-end Android phones: touch-first controls,
  portrait and landscape layouts, local save
- Built with an AI-assisted development workflow, with automated QC gates
  (simulation, regression and layout probes) before every release

## Status

Actively developed. This repository hosts the playable web build;
GitHub Pages serves `index.html` from the repo root.
