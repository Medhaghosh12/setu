export type BrowserTranslator = {
  translate: (text: string) => Promise<string>;
  destroy?: () => void;
};
export type TranslatorFactory = {
  availability: (options: {
    sourceLanguage: string;
    targetLanguage: string;
  }) => Promise<string>;
  create: (options: {
    sourceLanguage: string;
    targetLanguage: string;
    monitor?: (monitor: {
      addEventListener: (
        name: string,
        handler: (event: { loaded: number }) => void,
      ) => void;
    }) => void;
  }) => Promise<BrowserTranslator>;
};
export function browserTranslator(): TranslatorFactory | undefined {
  return (window as unknown as { Translator?: TranslatorFactory }).Translator;
}

// Translate text nodes/accessible labels only: never form values, hrefs, IDs,
// branch facts marked translate=no, transcripts or application state.
export function pageTranslator() {
  const nodes = new Map<
    Text,
    { source: string; output: string; language: string }
  >();
  const attrs = new Map<
    Element,
    Map<string, { source: string; output: string; language: string }>
  >();
  const cache = new Map<string, Promise<string>>();
  const excluded =
    "script,style,noscript,code,pre,textarea,input,[translate='no'],.voice-transcript-log";
  let epoch = 0;
  function restore() {
    epoch++;
    for (const [node, v] of nodes)
      if (node.isConnected && node.data === v.output) node.data = v.source;
    for (const [element, values] of attrs)
      if (element.isConnected)
        for (const [name, v] of values)
          if (element.getAttribute(name) === v.output)
            element.setAttribute(name, v.source);
  }
  async function apply(translator: BrowserTranslator, language: string) {
    const run = epoch;
    let changed = 0;
    const translate = (source: string) => {
      const key = language + ":" + source;
      if (!cache.has(key)) {
        if (cache.size > 2000) cache.clear();
        cache.set(key, translator.translate(source));
      }
      return cache.get(key)!;
    };
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    const texts: Text[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode as Text);
    for (const node of texts) {
      if (run !== epoch) return changed;
      if (
        !node.parentElement ||
        node.parentElement.closest(excluded) ||
        !node.data.trim() ||
        /^[\d\s₹,.:%/+()–—−-]+$/.test(node.data)
      )
        continue;
      const previous = nodes.get(node);
      if (previous?.output === node.data && previous.language === language)
        continue;
      const source =
        previous?.output === node.data ? previous.source : node.data;
      const before = node.data;
      const output =
        (source.match(/^\s*/)?.[0] || "") +
        (await translate(source.trim())) +
        (source.match(/\s*$/)?.[0] || "");
      if (run !== epoch) return changed;
      if (!output.trim()) throw Error("empty translation");
      if (node.isConnected && node.data === before) {
        nodes.set(node, { source, output, language });
        if (node.data !== output) {
          node.data = output;
          changed++;
        }
      }
    }
    for (const element of document.querySelectorAll(
      "[aria-label],[placeholder],[title],img[alt]",
    )) {
      if (run !== epoch) return changed;
      if (element.closest("[translate='no']")) continue;
      const values = attrs.get(element) || new Map();
      attrs.set(element, values);
      for (const name of ["aria-label", "placeholder", "title", "alt"]) {
        const value = element.getAttribute(name);
        if (!value?.trim()) continue;
        const previous = values.get(name);
        if (previous?.output === value && previous.language === language)
          continue;
        const source = previous?.output === value ? previous.source : value;
        const output = await translate(source);
        if (run !== epoch) return changed;
        if (element.isConnected && element.getAttribute(name) === value) {
          values.set(name, { source, output, language });
          if (output !== value) {
            element.setAttribute(name, output);
            changed++;
          }
        }
      }
    }
    for (const [node] of nodes) if (!node.isConnected) nodes.delete(node);
    for (const [element] of attrs)
      if (!element.isConnected) attrs.delete(element);
    return changed;
  }
  return { apply, restore };
}
