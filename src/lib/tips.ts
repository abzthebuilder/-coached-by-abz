/** Cookie that remembers a one-time tip was dismissed. The layout reads it on the server,
 *  so the page is drawn with or without the tip from the start and nothing jumps as it loads. */
export const tipCookie = (id: string) => `abz-tip-${id}`;
