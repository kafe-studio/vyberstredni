import { withBase } from "./urls";

const LEAFLET_DIR = "/vendor/leaflet-1.9.4";
let loading: Promise<void> | null = null;

/** Appends a script or stylesheet and settles when it has loaded; a failed element is removed so a retry adds it anew. */
const attach = (element: HTMLScriptElement | HTMLLinkElement) =>
  new Promise<void>((resolve, reject) => {
    element.onload = () => resolve();
    element.onerror = () => {
      element.remove();
      reject(new Error(`Failed to load ${element instanceof HTMLScriptElement ? element.src : element.href}`));
    };
    document.head.appendChild(element);
  });

/**
 * Loads the self-hosted Leaflet (styles and script) once per page. Both must be in before a map is built: the default
 * marker icons find their images through the styles. A failed load can be retried.
 */
export const loadLeaflet = <T>(): Promise<T> => {
  const current = () => (window as Window & { L?: T }).L;
  const ready = current();
  if (ready) return Promise.resolve(ready);
  if (!loading) {
    const styles = document.createElement("link");
    styles.rel = "stylesheet";
    styles.href = withBase(`${LEAFLET_DIR}/leaflet.css`);
    const script = document.createElement("script");
    script.src = withBase(`${LEAFLET_DIR}/leaflet.js`);
    loading = Promise.all([attach(styles), attach(script)])
      .then(() => undefined)
      .catch((error: unknown) => {
        loading = null;
        return Promise.reject(error);
      });
  }
  return loading.then(() => {
    const leaflet = current();
    return leaflet ? leaflet : Promise.reject(new Error("Leaflet is missing after load"));
  });
};
