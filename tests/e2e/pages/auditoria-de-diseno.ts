import { Page } from '@playwright/test';

export interface Medicion { W: number; docW: number; bad: string[] }

/** Mide si la pantalla actual se desborda horizontalmente (no es una pantalla: es una utilidad de revisión visual). */
export class AuditoriaDeDiseno {
  readonly problemas: string[] = [];
  constructor(private readonly page: Page, private readonly textoPorcentaje = process.env.AUDIT_TEXT ?? '') {}

  /** AUDIT_TEXT=200 prueba con el texto al 200 %. */
  async prepararTextoAmpliado() {
    if (!this.textoPorcentaje) return;
    await this.page.addInitScript((t) => {
      const st = document.createElement('style');
      st.textContent = 'html{font-size:' + t + '% !important}';
      document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st));
    }, this.textoPorcentaje);
  }

  async medir(): Promise<Medicion> {
    return this.page.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const bad: string[] = [];
      const tieneScrollPropio = (el: Element | null) => {
        while (el) {
          const s = getComputedStyle(el);
          if (/(auto|scroll)/.test(s.overflowX) && el !== document.documentElement && el !== document.body) return true;
          el = el.parentElement;
        }
        return false;
      };
      document.querySelectorAll('body *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if ((r.right > W + 1 || r.left < -1) && !tieneScrollPropio(el.parentElement) && getComputedStyle(el).position !== 'fixed') {
          const t = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : '');
          bad.push(`${t}[${Math.round(r.left)}..${Math.round(r.right)}]`);
        }
      });
      return { W, docW: document.documentElement.scrollWidth, bad: [...new Set(bad)].slice(0, 6) };
    });
  }

  /** Revisa la pantalla actual y anota el problema si se desborda. */
  async revisar(etiqueta: string, ancho: number, alto: number, espera = 300) {
    await this.page.waitForTimeout(espera);
    const m = await this.medir();
    const prefijo = this.textoPorcentaje ? `texto${this.textoPorcentaje}% ` : '';
    if (m.docW > m.W + 1 || m.bad.length) this.problemas.push(`${ancho}x${alto} ${prefijo}${etiqueta}: docW=${m.docW} W=${m.W} ${m.bad.join(' | ')}`);
  }
}
