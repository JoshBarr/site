/** These files contain gzip bytes regardless of any HTTP content encoding. */
export function inflate(response: Response) {
  if (!response.ok || !response.body) throw Error(String(response.status));
  const raw = response.body.pipeThrough(new DecompressionStream("gzip"));

  return new Response(raw).arrayBuffer();
}
