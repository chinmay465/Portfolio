import { createElement } from 'react';

/** Shows the viewer page in an iframe (website). */
export function PanoFrame({ html, title }: { html: string; title: string }) {
  return createElement('iframe', {
    srcDoc: html,
    title,
    sandbox: 'allow-scripts',
    style: { border: 0, width: '100%', height: '100%', flex: 1, background: '#111' },
  });
}
