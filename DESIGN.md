---
name: OMG
description: Neutral developer-tool surfaces, readable commands, and direct installation paths.
colors:
  paper: '#ffffff'
  paper-raised: '#f5f5f5'
  ink: '#171717'
  ink-muted: '#626262'
  rule: '#e3e3e3'
  rule-strong: '#b5b5b5'
  signal: '#c23b15'
  signal-hover: '#a52d0c'
  signal-ink: '#ffffff'
  danger: '#b32d40'
  dark-paper: '#101010'
  dark-paper-raised: '#1b1b1b'
  dark-ink: '#f4f4f4'
  dark-ink-muted: '#adadad'
  dark-rule: '#303030'
  dark-rule-strong: '#666666'
  dark-signal: '#ff936e'
  dark-signal-hover: '#ffb49a'
  dark-signal-ink: '#171717'
  dark-danger: '#f08b95'
  workspace-paper: '#090909'
  workspace-paper-raised: '#111111'
  workspace-ink: '#f2f0ea'
  workspace-ink-muted: '#9f9b95'
  workspace-rule: rgb(242 240 234 / 0.13)
  workspace-rule-strong: rgb(242 240 234 / 0.28)
  workspace-signal: '#ff5f38'
  workspace-signal-hover: '#ff7655'
  workspace-signal-ink: '#090909'
  workspace-danger: '#ed707a'
  terminal-bg: '#171717'
  terminal-ink: '#ededed'
  terminal-muted: '#ababab'
  terminal-rule: '#383838'
  terminal-output: '#d6d6d6'
  terminal-selected: '#ff936e'
typography:
  display:
    fontFamily: "'Archivo Variable', 'Archivo Fallback', system-ui, sans-serif"
    fontSize: clamp(2rem, 3.7vw, 3.4rem)
    fontWeight: 720
    lineHeight: 1.08
    letterSpacing: -0.035em
  headline:
    fontFamily: "'Archivo Variable', 'Archivo Fallback', system-ui, sans-serif"
    fontSize: clamp(1.5rem, 2.6vw, 2.2rem)
    fontWeight: 680
    lineHeight: 1.15
    letterSpacing: -0.03em
  title:
    fontFamily: "'Archivo Variable', 'Archivo Fallback', system-ui, sans-serif"
    fontSize: 1.375rem
    fontWeight: 650
    letterSpacing: -0.02em
  body:
    fontFamily: "'Archivo Variable', 'Archivo Fallback', system-ui, sans-serif"
    fontSize: 0.9375rem
    lineHeight: 1.75
  label:
    fontFamily: "'Archivo Variable', 'Archivo Fallback', system-ui, sans-serif"
    fontSize: 0.8125rem
    fontWeight: 600
  code:
    fontFamily: "'IBM Plex Mono', 'Plex Mono Fallback', ui-monospace, monospace"
    fontSize: clamp(0.75rem, 1.3vw, 0.9375rem)
rounded:
  square: '0'
  control: 6px
  panel: 12px
spacing:
  half: 0.5rem
  three-quarter: 0.75rem
  one: 1rem
  one-quarter: 1.25rem
  one-half: 1.5rem
  two: 2rem
  two-half: 2.5rem
  three: 3rem
components:
  button-primary:
    backgroundColor: '{colors.signal}'
    textColor: '{colors.signal-ink}'
    rounded: '{rounded.control}'
    padding: 0.75rem 1.1rem
  button-primary-hover:
    backgroundColor: '{colors.signal-hover}'
  button-outline:
    textColor: '{colors.ink}'
    rounded: '{rounded.control}'
    padding: 0.65rem 1rem
  button-outline-hover:
    backgroundColor: '{colors.signal}'
    textColor: '{colors.signal-ink}'
  button-copy:
    backgroundColor: '{colors.ink}'
    textColor: '{colors.paper}'
    rounded: '{rounded.control}'
    padding: 0.65rem 1rem
  button-copy-hover:
    backgroundColor: '{colors.signal}'
    textColor: '{colors.signal-ink}'
  input-login:
    backgroundColor: transparent
    textColor: '{colors.ink}'
    rounded: '{rounded.square}'
    padding: 0.8rem 1rem
  panel-install:
    backgroundColor: '{colors.paper-raised}'
    rounded: '{rounded.control}'
    padding: 0.75rem 0.75rem 0.75rem 1.25rem
  panel-command:
    backgroundColor: '{colors.terminal-bg}'
    textColor: '{colors.terminal-ink}'
    rounded: '{rounded.panel}'
---

# Design System: OMG

## Design direction

The public design approved on 2026-11-11 uses neutral surfaces and reserves orange for actions, selection and focus. The references were bun.com and ripgrep.dev. Preserve the independent dark theme of the authenticated workspaces.

Use command output that developers can inspect. Label representative fixtures and qualify benchmark comparisons when the workloads differ. Give the reader a complete transcript with reduced motion and keep the primary actions usable at narrow widths.
