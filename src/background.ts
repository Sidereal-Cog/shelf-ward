/**
 * Background service worker. Shelf Ward has no popup, so clicking the toolbar
 * icon opens the options page (the blocked authors list) instead.
 */
import browser from 'webextension-polyfill';

browser.action.onClicked.addListener(() => {
  void browser.runtime.openOptionsPage();
});
