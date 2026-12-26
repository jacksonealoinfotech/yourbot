/** Options of the embeddable widget: the `data-*` attributes of its script tag. */
export interface WidgetAppearance {
  /** `data-title`; empty uses the website's name. */
  title: string;
  /** `data-greeting`; empty uses the default. */
  greeting: string;
  /** `data-color`, a hex colour. */
  color: string;
  /** `data-theme`; `auto` follows the visitor's device. */
  theme: 'light' | 'dark' | 'auto';
  /** `data-position` */
  position: 'right' | 'left';
}
