/**
 * Unit Tests for npo-dl
 * Tests core functionality without requiring network access
 */

import { assertEquals, assertThrows } from "jsr:@std/assert";
import { generateFileName } from "../utils.js";
import { parseEmbeddedJson } from "../embedded-json.js";

Deno.test("parseEmbeddedJson reads the JSON script, not later scripts", () => {
  const html = '<script type="application/json">{"query":{"programSlug":"test"}}</script>' +
    "<script>window.after = true;</script>";
  assertEquals(parseEmbeddedJson(html, "https://npo.nl/test"), {
    query: { programSlug: "test" },
  });
});

Deno.test("parseEmbeddedJson extracts episode data from Flight chunks", () => {
  const data = { productId: "BV_101414794", title: "Met de kraan open" };
  const stream = JSON.stringify({ state: { data, dataUpdateCount: 1 }, queryKey: ["program:detail-test"] });
  const payload = JSON.stringify(stream);
  const html = `<script>self.__next_f.push([1,${payload}])</script>`;
  const parsed = parseEmbeddedJson(html, "https://npo.nl/start/afspelen/test");
  assertEquals(parsed.query.programSlug, "test");
  assertEquals(parsed.props.pageProps.dehydratedState.queries[0].state.data, data);
});

Deno.test("parseEmbeddedJson treats the afleveringen route as a series", () => {
  const parsed = parseEmbeddedJson("<html>series page</html>", "https://npo.nl/start/serie/pro-deo/afleveringen");
  assertEquals(parsed.query, { seriesSlug: "pro-deo" });
});

Deno.test("parseEmbeddedJson reads a season under the afleveringen route", () => {
  const data = [{ slug: "episode-1" }];
  const flight = `<script>self.__next_f.push([1,${
    JSON.stringify(JSON.stringify({ state: { data, dataUpdateCount: 1 }, queryKey: ["programs:season-id"] }))
  }])</script>`;
  const parsed = parseEmbeddedJson(flight, "https://npo.nl/start/serie/the-assassin/afleveringen/seizoen-2");
  assertEquals(parsed.query, { seriesSlug: "the-assassin", seasonSlug: ["seizoen-2"] });
  assertEquals(parsed.props.pageProps.dehydratedState.queries[0].state.data, data);
});

Deno.test("parseEmbeddedJson selects the season query from a season page", () => {
  const episode = { slug: "episode-1", series: { slug: "show" }, season: { slug: "seizoen-1" } };
  const flight = [
    { state: { data: { title: "Show" }, dataUpdateCount: 1 }, queryKey: ["series:detail-show"] },
    { state: { data: [episode], dataUpdateCount: 1 }, queryKey: ["programs:season-season-id"] },
  ].map((item, index) =>
    `<script>self.__next_f.push([1,${JSON.stringify(`${index}:${JSON.stringify(item)}`)}])</script>`
  ).join("");
  const parsed = parseEmbeddedJson(flight, "https://npo.nl/start/serie/show/seizoen-1");
  assertEquals(parsed.props.pageProps.dehydratedState.queries[0].state.data, [episode]);
});

Deno.test("parseEmbeddedJson reports pages without embedded JSON clearly", () => {
  assertThrows(
    () => parseEmbeddedJson('<html><body class="bg-error">blocked</body></html>', "https://npo.nl/test"),
    Error,
    "No embedded NPO data found",
  );
});

const episode = {
  series: "Test Series",
  season: "Seizoen 1",
  title: "Test Episode",
  programKey: "Afl. 1•1",
};

Deno.test("generateFileName formats episode data correctly", () => {
  assertEquals(generateFileName(episode), "Test Series - S01E01 - Test Episode");
});

Deno.test("generateFileName removes illegal characters", () => {
  assertEquals(
    generateFileName({ ...episode, series: 'Test "Series"', title: "Episode: <Test>" }),
    "Test #Series# - S01E01 - Episode# #Test#",
  );
});

Deno.test("generateFileName handles numeric program keys", () => {
  assertEquals(generateFileName({ ...episode, programKey: "1" }), "Test Series - S01E01 - Test Episode");
});

Deno.test("generateFileName rejects invalid episode numbers", () => {
  assertThrows(
    () => generateFileName({ ...episode, programKey: "unknown" }),
    Error,
    "Could not determine season/episode number",
  );
});
