import browser from 'webextension-polyfill';

browser.action.onClicked.addListener(() => {
  void browser.runtime.openOptionsPage();
});
