/**
 * Entry point for the options page. Mounts `<Options />` into the `#root`
 * element of `options.html` and loads the Tailwind styles.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { Options } from './Options';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Options />
  </StrictMode>,
);
