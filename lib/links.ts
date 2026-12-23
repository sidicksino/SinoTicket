import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";

/** Opens what a notification points to: a page of the app, or a page of the web. Anything else is ignored. */
export function openLink(link: string) {
  if (/^https:\/\//.test(link)) return void WebBrowser.openBrowserAsync(link).catch(() => {});
  if (!/^\/(?!\/)/.test(link)) return;
  // Tabs are already open under the current page: go back to them instead of opening a second set.
  if (/\/ticket$/.test(link)) router.dismissTo("/ticket");
  else router.push(link as Href);
}
