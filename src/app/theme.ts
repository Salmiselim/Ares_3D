/* ============================================
   ARES 3D Studio — Light / dark mode
   --------------------------------------------
   By default the site follows the phone or computer's own setting, and
   changes with it (e.g. when the phone switches to dark at night).
   The toggle overrides it and is remembered; picking the same mode as the
   device puts it back on automatic.
   The first paint is handled by a tiny script in index.html, so the page
   never flashes the wrong colours. The colours live in styles.css.
   ============================================ */

import { DOCUMENT, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type Theme = 'light' | 'dark';
const STORAGE_KEY = 'ares-theme';
const FADE_MS = 350;

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private media?: MediaQueryList;
  private started = false;

  /** The mode currently shown. */
  readonly theme = signal<Theme>('light');

  /** Syncs with what index.html already applied, and follows the device from now on. */
  init(): void {
    if (!this.isBrowser || this.started) return;
    this.started = true;
    this.media = window.matchMedia('(prefers-color-scheme: dark)');
    this.theme.set(this.saved() ?? this.deviceTheme());
    this.apply(this.theme(), false);
    this.media.addEventListener('change', () => {
      if (!this.saved()) this.set(this.deviceTheme()); // on automatic: follow the device
    });
  }

  toggle(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    try {
      // Same as the device → back to automatic; otherwise remember the choice.
      if (next === this.deviceTheme()) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    this.set(next);
  }

  private set(theme: Theme): void {
    this.theme.set(theme);
    this.apply(theme, true);
  }

  private apply(theme: Theme, fade: boolean): void {
    const root = this.document.documentElement;
    if (root.getAttribute('data-theme') === theme) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fade || reduceMotion) {
      root.setAttribute('data-theme', theme);
      return;
    }
    // Fade colours only during the switch, then remove the transitions again.
    root.classList.add('theme-fade');
    root.setAttribute('data-theme', theme);
    setTimeout(() => root.classList.remove('theme-fade'), FADE_MS + 50);
  }

  private saved(): Theme | null {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return v === 'light' || v === 'dark' ? v : null;
    } catch {
      return null;
    }
  }

  private deviceTheme(): Theme {
    const dark = this.media ? this.media.matches : window.matchMedia('(prefers-color-scheme: dark)').matches;
    return dark ? 'dark' : 'light';
  }
}
