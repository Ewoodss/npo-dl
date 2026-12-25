// Parse the legacy JSON script or convert the current Flight payload to its old shape.
function parseEmbeddedJson(html, url) {
  const json = html.match(/<script\b(?=[^>]*\btype=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (json !== undefined) return parseJson(json, url);
  return parseFlight(html, url);
}

// Decode the quoted strings carried by Next.js Flight script chunks.
function getFlightText(html, url) {
  const text = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g)]
    .map(([_, chunk]) => JSON.parse(chunk)).join("");
  if (!text) throw new Error(`No embedded NPO data found in response for ${url}`);
  return text;
}

// Read the season list when present, otherwise the page's program detail.
function getEpisodeQuery(text, url) {
  const matches = [...text.matchAll(/queryKey[^\[]*\["([^"]+)"\]/g)];
  const query = matches.find((match) => match[1].startsWith("programs:season")) ??
    matches.find((match) => match[1].startsWith("program:detail"));
  if (!query) throw new Error(`Could not extract NPO program query data from response for ${url}`);

  const marker = text.lastIndexOf('"data":', query.index);
  const start = marker + '"data":'.length;
  const end = text.indexOf(',"dataUpdateCount"', start);
  if (marker < 0 || end < 0) throw new Error(`Could not extract NPO query data from response for ${url}`);
  const value = text.slice(start, end);
  return { queryKey: query[1], data: parseJson(value, url) };
}

// Keep callers on the same structure used by the legacy page parser.
function parseFlight(html, url) {
  const route = new URL(url).pathname.split("/").filter(Boolean).slice(1);
  if (route[0] === "serie" && (route.length === 2 || route[2] === "afleveringen" && !route[3])) {
    return { query: { seriesSlug: route[1] } };
  }

  const { queryKey, data } = getEpisodeQuery(getFlightText(html, url), url);
  const season = route[2] === "afleveringen" ? route[3] : route[2];
  const query = route[0] === "serie" ? { seriesSlug: route[1], seasonSlug: [season] } : { programSlug: route.at(-1) };
  const queries = [{ queryKey: [queryKey], state: { data } }];
  return { query, props: { pageProps: { dehydratedState: { queries } } } };
}

// Centralize JSON errors from both page formats.
function parseJson(text, url) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid embedded JSON in NPO response for ${url}: ${error.message}`);
  }
}

export { parseEmbeddedJson };
