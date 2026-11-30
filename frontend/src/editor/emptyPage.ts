/**
 * What a page with no saved content starts from: one empty paragraph, encoded once with a fixed Yjs client id.
 * Every tab must start a new page from these exact bytes. If each one let the editor create its own first
 * block, their documents would have unrelated roots, and merging two of them (stale save, D6) makes the
 * editor throw one side's text away. The test in schema.node.test.ts regenerates and compares it.
 */
export const EMPTY_PAGE_STATE =
  'AQcBAAcBDmRvY3VtZW50LXN0b3JlAwpibG9ja0dyb3VwBwABAAMOYmxvY2tDb250YWluZXIHAAEBAwlwYXJhZ3JhcGgoAAECD2JhY2tncm91bmRDb2xvcgF3B2RlZmF1bHQoAAECCXRleHRDb2xvcgF3B2RlZmF1bHQoAAECDXRleHRBbGlnbm1lbnQBdwRsZWZ0KAABAQJpZAF3C2ZpcnN0LWJsb2NrAA=='
