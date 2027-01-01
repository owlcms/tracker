import { LitElement, css, html, svg } from 'lit';

/**
 * The few icons that the board uses, in place of the Vaadin component that OWLCMS has. The shapes are those of @vaadin/icons
 * (Apache License 2.0), and the style is that of the component.
 */
const SHAPES = {
	'vaadin:arrow-circle-down': 'M0 8c0 4.4 3.6 8 8 8s8-3.6 8-8-3.6-8-8-8c-4.4 0-8 3.6-8 8zM9 9.6l1.8-1.8 1.4 1.4-4.2 4.2-4.2-4.2 1.4-1.4 1.8 1.8v-6.6h2v6.6z',
	'vaadin:check-circle': 'M8 0c-4.4 0-8 3.6-8 8s3.6 8 8 8 8-3.6 8-8-3.6-8-8-8zM7.1 11.7l-4.2-4.1 1.4-1.4 2.7 2.7 5-4.9 1.4 1.4-6.3 6.3z',
	'vaadin:circle-thin': 'M8 1c3.9 0 7 3.1 7 7s-3.1 7-7 7-7-3.1-7-7 3.1-7 7-7zM8 0c-4.4 0-8 3.6-8 8s3.6 8 8 8 8-3.6 8-8-3.6-8-8-8v0z',
	'vaadin:circle': 'M8 0c-4.4 0-8 3.6-8 8s3.6 8 8 8 8-3.6 8-8-3.6-8-8-8z',
	'vaadin:close-circle': 'M8 0c-4.4 0-8 3.6-8 8s3.6 8 8 8 8-3.6 8-8-3.6-8-8-8zM12.2 10.8l-1.4 1.4-2.8-2.8-2.8 2.8-1.4-1.4 2.8-2.8-2.8-2.8 1.4-1.4 2.8 2.8 2.8-2.8 1.4 1.4-2.8 2.8 2.8 2.8z'
};

class BoardIcon extends LitElement {
	static properties = { icon: {} };

	static styles = css`
		:host {
			display: inline-flex;
			justify-content: center;
			align-items: center;
			box-sizing: border-box;
			vertical-align: middle;
			width: 1.5em;
			height: 1.5em;
			fill: currentColor;
		}
		svg {
			display: block;
			width: 100%;
			height: 100%;
			overflow: visible;
		}
	`;

	render() {
		return html`<svg viewBox="0 0 16 16" aria-hidden="true">${svg`<path d=${SHAPES[this.icon] || ''}></path>`}</svg>`;
	}
}

if (!customElements.get('vaadin-icon')) customElements.define('vaadin-icon', BoardIcon);
