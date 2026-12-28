---
status: accepted
date: 2026-12-28
decision-makers: Project owner (Solution Architect)
---

# Use MUI as the UI component library

## Context and Problem Statement

ADR-0005 chose React with Vite and left the component library to V1-09, the
first story with real UI. The schema editor, and the forms (V1-10) and lists
(V1-11) after it, need inputs, tables, dialogs and a data grid, and every page
must be keyboard-navigable with a label on every input.

## Decision Drivers

* Accessibility built in: labelled inputs, focus handling, accessible dialogs.
* Covers what the next stories need, such as a data grid and date pickers.
* Little styling work, and familiar to other developers.

## Considered Options

* MUI (Material UI) 9
* React Aria Components
* Plain HTML with our own CSS

## Decision Outcome

Chosen option: "MUI (Material UI) 9", because it has accessible components for
everything V1-09 to V1-11 need, including a free data grid (MUI X) and date
pickers, and it is the most widely used React component library.

The app uses MUI's light and dark colour schemes, following the system
setting. MUI's red buttons have too little contrast with white text in dark
mode, so they use black text there; the end-to-end accessibility checks
(ADR-0060) run in both modes.

### Consequences

* Good, because inputs, dialogs and tables are accessible without extra work.
* Good, because V1-10 and V1-11 can use MUI's date pickers and data grid.
* Bad, because it is a large download: the libraries are about 210 kB
  compressed. They are kept in a file of their own, so browsers keep them
  cached across app updates.
* Neutral, because the app has the recognisable Material look.

## Pros and Cons of the Options

### MUI (Material UI) 9

* Good, because it is complete and accessible, with a data grid.
* Bad, because of its size.

### React Aria Components

* Good, because it is the most rigorous about accessibility.
* Bad, because it has no styling and no data grid, so it would need our own
  CSS and a second library.

### Plain HTML with our own CSS

* Good, because there is nothing to download.
* Bad, because every component, and its accessibility, would be ours to build.

## More Information

Decided in the V1-09 design proposal, decision D1. Completes ADR-0005.
