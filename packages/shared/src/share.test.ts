import { describe, expect, it } from "vitest";
import { ogText, shareCaption, shareLinks, shareTones, verifyUrl, type CertificateShareInput, type ShareTone, type Track } from "./share";
import { fromShareTrack, toShareTrack } from "./api/enums";

const TRACKS: Track[] = ["EN", "BN", "MIX"];
const TONES: ShareTone[] = ["professional", "proud", "short"];
const MISSIONS = ["7-Day English Starter", "15-Day English Idioms Challenge", "15-Day Bagdhara Challenge", "15-Day Bilingual Challenge"];

const base: CertificateShareInput = {
  code: "PI-7K2X-9A",
  name: "Rahim Uddin",
  mission: "7-Day English Starter",
  track: "EN",
  days: 7,
  items: 35,
  accuracy: 92,
  issuedAt: new Date("2026-12-03T10:00:00Z"),
};

describe("share captions", () => {
  it("tones listed", () => {
    expect(shareTones.map((t) => t.id)).toEqual(TONES);
  });

  it("every track × tone is under 600 characters, even with long names and 3-digit numbers", () => {
    for (const track of TRACKS)
      for (const tone of TONES)
        for (const mission of MISSIONS) {
          const c = { ...base, track, mission, name: "Mohammad Abdur Rahman Chowdhury Talukder", days: 15, items: 120, accuracy: 100 };
          const caption = shareCaption(c, tone);
          expect(caption.length, `${track}/${tone}`).toBeLessThan(600);
          expect(caption).toContain(verifyUrl(c.code));
          expect(caption).toContain(mission);
          expect(caption).not.toMatch(/\{\w+\}/);
        }
  });

  it("fills unit + hashtags per track; default tone is professional", () => {
    expect(shareCaption({ ...base, track: "BN" }, "short")).toContain("Bangla idioms (বাগধারা)");
    expect(shareCaption({ ...base, track: "BN" }, "short")).toContain("#Bagdhara");
    expect(shareCaption({ ...base, track: "MIX" }, "short")).toContain("English–Bangla idiom pairs");
    expect(shareCaption(base)).toBe(shareCaption(base, "professional"));
    expect(shareCaption(base, "proud")).toContain("92%");
  });

  it("og text", () => {
    expect(ogText(base)).toEqual({
      title: "Rahim Uddin completed the 7-Day English Starter",
      description: "35 English idioms in 7 days · 92% on the final exam · Verified certificate from Bidyava: Phrases and Idioms",
      badge: "🎉 Rahim earned a new certificate",
    });
  });
});

describe("share links", () => {
  const caption = shareCaption(base, "proud");
  const links = shareLinks(base, caption);

  it("verify URL", () => {
    expect(links.url).toBe("https://phraseidioms.app/v/PI-7K2X-9A");
    expect(verifyUrl("PI-7K2X-9A", false)).toBe("phraseidioms.app/v/PI-7K2X-9A");
  });

  it("everything is URL-encoded and round-trips", () => {
    const post = new URL(links.linkedinPost);
    expect(post.origin + post.pathname).toBe("https://www.linkedin.com/feed/");
    expect(post.searchParams.get("shareActive")).toBe("true");
    expect(post.searchParams.get("text")).toBe(caption);
    expect(links.linkedinPost).not.toMatch(/[ \n#🎉✅]/);

    expect(new URL(links.linkedinUrlOnly).searchParams.get("url")).toBe(links.url);
    expect(new URL(links.facebook).searchParams.get("u")).toBe(links.url);
    expect(links.facebook).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(links.url)}`);

    const add = new URL(links.linkedinAddToProfile);
    expect(add.searchParams.get("startTask")).toBe("CERTIFICATION_NAME");
    expect(add.searchParams.get("name")).toBe(base.mission);
    expect(add.searchParams.get("organizationName")).toBe("Bidyava: Phrases and Idioms");
    expect(links.linkedinAddToProfile).toContain("organizationName=Bidyava%3A%20Phrases%20and%20Idioms");
    expect(add.searchParams.get("issueYear")).toBe("2026");
    expect(add.searchParams.get("issueMonth")).toBe("12");
    expect(add.searchParams.get("certUrl")).toBe(links.url);
    expect(add.searchParams.get("certId")).toBe("PI-7K2X-9A");
  });

  it("issue month uses UTC (no off-by-one at month edges)", () => {
    const l = shareLinks({ ...base, issuedAt: new Date("2026-01-31T23:30:00Z") }, "x");
    expect(new URL(l.linkedinAddToProfile).searchParams.get("issueMonth")).toBe("1");
  });
});

describe("track mapping (shared)", () => {
  it("Track ⇄ ShareTrack", () => {
    expect(toShareTrack("ENGLISH")).toBe("EN");
    expect(toShareTrack("BANGLA")).toBe("BN");
    expect(toShareTrack("MIXED")).toBe("MIX");
    for (const t of TRACKS) expect(toShareTrack(fromShareTrack(t))).toBe(t);
  });
});
