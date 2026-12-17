// KrasApp: haalt de tekst op van een Google-document, -spreadsheet of -presentatie die met een link is gedeeld.
// Alleen voor wie bronnen mag toevoegen (supabase/028_bronnen.sql). Er zijn geen secrets nodig.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX = 5_000_000;
const PRIVE = "Dit bestand is niet openbaar. Zet het in Google bij Delen op 'Iedereen met de link', of download het als Word of PDF en kies dat bestand.";

function antwoord(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// Alleen het kenmerk uit de link wordt gebruikt. Het adres maken we zelf, zodat de functie nooit andere sites opent.
export function exportLink(link: unknown) {
  const m = /^https:\/\/docs\.google\.com\/(?:a\/[^/]+\/)?(document|spreadsheets|presentation)\/(?:u\/\d+\/)?d\/([\w-]{20,100})(?:[/?#]|$)/.exec(String(link || "").trim());
  if (!m || m[2] === "e") return null;
  const [, soort, id] = m;
  if (soort === "document") return `https://docs.google.com/document/d/${id}/export?format=txt`;
  if (soort === "presentation") return `https://docs.google.com/presentation/d/${id}/export/txt`;
  const tab = /[#&?]gid=(\d+)/.exec(String(link));
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${tab ? "&gid=" + tab[1] : ""}`;
}

function bestandsnaam(kop: string | null) {
  const ster = /filename\*=UTF-8''([^;]+)/i.exec(kop || "");
  try { if (ster) return decodeURIComponent(ster[1]).replace(/\.(txt|csv)$/i, ""); } catch { /* onleesbare naam */ }
  const gewoon = /filename="([^"]+)"/i.exec(kop || "");
  return gewoon ? gewoon[1].replace(/\.(txt|csv)$/i, "") : "";
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return antwoord(405, { error: "Alleen POST" });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return antwoord(401, { error: "Log opnieuw in." });
    const mag = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/can_edit_documents", {
      method: "POST",
      headers: { Authorization: auth, apikey: req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "", "Content-Type": "application/json" },
      body: JSON.stringify({ cat: "oefenstof" }),
    });
    if (!mag.ok) return antwoord(mag.status === 401 ? 401 : 503, { error: mag.status === 401 ? "Log opnieuw in." : "Je rechten konden niet worden gecontroleerd." });
    if ((await mag.json()) !== true) return antwoord(403, { error: "Je mag geen bronnen toevoegen." });

    let url = exportLink((await req.json().catch(() => null))?.link);
    if (!url) return antwoord(400, { error: "Dit is geen link naar een Google-document, -spreadsheet of -presentatie." });

    const signal = AbortSignal.timeout(25_000);
    let res: Response | null = null;
    for (let i = 0; i < 6; i++) {
      res = await fetch(url, { redirect: "manual", signal });
      const naar: string | null = res.headers.get("location");
      if (res.status < 300 || res.status >= 400 || !naar) break;
      const doel: URL = new URL(naar, url);
      if (doel.hostname === "accounts.google.com") return antwoord(422, { error: PRIVE });
      if (doel.protocol !== "https:" || !(doel.hostname === "docs.google.com" || doel.hostname.endsWith(".googleusercontent.com"))) return antwoord(422, { error: PRIVE });
      url = doel.href;
      res = null;
    }
    if (!res) return antwoord(502, { error: "Google gaf geen bestand terug. Probeer het opnieuw." });
    if (res.status === 404) return antwoord(422, { error: "Dit bestand bestaat niet of de link klopt niet." });
    if (res.status === 401 || res.status === 403) return antwoord(422, { error: PRIVE });
    if (!res.ok) { console.error("google", res.status); return antwoord(502, { error: "Google kon dit bestand niet omzetten. Download het als Word of PDF en kies dat bestand." }); }
    if ((res.headers.get("content-type") || "").includes("text/html")) return antwoord(422, { error: PRIVE });

    const delen: string[] = [];
    const lezer = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    for (let n = 0; ;) {
      const { done, value } = await lezer.read();
      if (done) break;
      n += value.length;
      if (n > MAX) { await lezer.cancel(); return antwoord(422, { error: "Dit bestand is te groot. Splits het op in kleinere delen." }); }
      delen.push(value);
    }
    return antwoord(200, { titel: bestandsnaam(res.headers.get("content-disposition")), tekst: delen.join("") });
  } catch (e) {
    console.error(e);
    const traag = (e as Error).name === "TimeoutError";
    return antwoord(traag ? 504 : 500, { error: traag ? "Google reageert te langzaam. Probeer het opnieuw." : "Er ging iets mis. Probeer het opnieuw." });
  }
}

Deno.serve(handler);
