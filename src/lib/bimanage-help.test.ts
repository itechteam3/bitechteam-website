// The BiManage help fetch runs at build time; when the API is down the pages
// must fall back to the help centre link (never a hard-coded copy).
import { describe, expect, it, vi } from "vitest";
import { BIMANAGE_FAQ_API, BIMANAGE_HELP_URL, fetchHelpArticles, helpArticleUrl, helpLink, pickArticles, type HelpArticle } from "./bimanage-help";

const ok = (data: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) });
const sample = [
  { _id: "1", slug: "create-your-account", question: "How to create your BiManage account", summary: "Sign up.", answer: "**md**", category: "getting_started" },
  { _id: "2", slug: "how-plans-work", question: "How BiManage plans work", summary: "The plans.", answer: "", category: "billing" },
  { _id: "3", slug: "Bad Slug!", question: "Ignored", summary: "", category: "x" },
];
const quiet = () => {};

describe("fetchHelpArticles", () => {
  it("returns cleaned articles from the public API", async () => {
    const fetchImpl = vi.fn(() => ok(sample));
    const list = await fetchHelpArticles({ fetchImpl, log: quiet });
    expect(fetchImpl).toHaveBeenCalledWith(BIMANAGE_FAQ_API, expect.anything());
    expect(list?.map((a) => a.slug)).toEqual(["create-your-account", "how-plans-work"]);
    expect(list?.[0]).toEqual({ slug: "create-your-account", question: "How to create your BiManage account", summary: "Sign up.", category: "getting_started" });
  });

  it("retries once, then returns null when the API keeps failing", async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new Error("ECONNRESET")));
    expect(await fetchHelpArticles({ fetchImpl, log: quiet })).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("succeeds on the retry after a cold-start error", async () => {
    const fetchImpl = vi
      .fn()
      .mockReturnValueOnce(Promise.resolve({ ok: false, status: 502, json: () => Promise.resolve({}) }))
      .mockReturnValueOnce(ok(sample));
    expect((await fetchHelpArticles({ fetchImpl, log: quiet }))?.length).toBe(2);
  });

  it("gives up after the timeout (aborts the request)", async () => {
    const fetchImpl = vi.fn(
      (_url: string, init?: { signal?: AbortSignal }) =>
        new Promise<never>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    expect(await fetchHelpArticles({ fetchImpl, timeoutMs: 20, retries: 1, log: quiet })).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("treats a non-list or empty response as a failure", async () => {
    expect(await fetchHelpArticles({ fetchImpl: () => ok({ message: "x" }), retries: 0, log: quiet })).toBeNull();
    expect(await fetchHelpArticles({ fetchImpl: () => ok([]), retries: 0, log: quiet })).toBeNull();
  });
});

describe("fallback rendering data", () => {
  const list: HelpArticle[] = [{ slug: "how-plans-work", question: "Q", summary: "S", category: "billing" }];

  it("shows no articles (only the help centre link) when the fetch failed", () => {
    expect(pickArticles(null)).toEqual([]);
  });

  it("picks featured articles in order and skips missing ones", () => {
    expect(pickArticles(list).map((a) => a.slug)).toEqual(["how-plans-work"]);
  });

  it("links a question to its article, or to the help centre", () => {
    expect(helpLink(list, "how-plans-work").href).toBe(helpArticleUrl("how-plans-work"));
    expect(helpArticleUrl("how-plans-work")).toBe("https://bimanage-frontend.vercel.app/help/how-plans-work");
    expect(helpLink(list, "missing").href).toBe(BIMANAGE_HELP_URL);
    expect(helpLink(null, "how-plans-work").href).toBe(BIMANAGE_HELP_URL);
    expect(helpLink(list, null).href).toBe(BIMANAGE_HELP_URL);
  });
});
