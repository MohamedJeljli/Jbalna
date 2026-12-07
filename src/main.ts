import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { loadTranslations } from './app/core/i18n/i18n';

// The dictionary of the chosen language is loaded first, so the first screen is already translated.
loadTranslations()
  .then(() => bootstrapApplication(App, appConfig))
  .catch((err) => console.error(err));
