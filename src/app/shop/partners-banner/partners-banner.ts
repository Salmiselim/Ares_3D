import { Component, inject } from '@angular/core';

import { I18n } from '../../i18n';
import { PARTNERS, partnerSize } from '../../partners';

const SPEED = 28;     // px per second: a slow, calm slide
const GAP = 64;       // space between logos; keep in step with --gap in partners-banner.css
const WIDEST = 1100;  // the banner's max width (.marquee in partners-banner.css)

/** One layer of a logo: its own colours (an image), or a part recoloured per theme (a mask). */
interface LogoLayer {
  image?: string;
  mask?: string;
  light?: string;
  dark?: string;
}

/** "Our partners": the partner logos sliding slowly in a loop. */
@Component({
  selector: 'app-partners-banner',
  standalone: true,
  templateUrl: './partners-banner.html',
  styleUrl: './partners-banner.css',
})
export class PartnersBanner {
  private readonly i18n = inject(I18n);
  readonly t = this.i18n.t.bind(this.i18n);

  readonly count = PARTNERS.length;
  private readonly logos = PARTNERS.map((p) => ({
    name: p.name,
    ...partnerSize(p),
    layers: [
      ...(p.colour ? [{ image: `url('partners/${p.id}.png')` }] : []),
      ...p.inks.map((ink, i) => ({ mask: `url('partners/${p.id}-ink${i + 1}.png')`, ...ink })),
    ] as LogoLayer[],
  }));
  private readonly rowWidth = this.logos.reduce((sum, l) => sum + l.w + GAP, 0);
  /** Enough copies of the row to always fill the banner; an even number, so the loop is seamless. */
  readonly copies = 2 * Math.max(1, Math.ceil(WIDEST / this.rowWidth));
  readonly loop = Array.from({ length: this.copies }, () => this.logos).flat();
  /** One loop moves the row by half its length. */
  readonly seconds = Math.round((this.rowWidth * this.copies) / 2 / SPEED);
}
