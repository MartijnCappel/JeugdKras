import React, { useState, useEffect } from "react";
import { supabase, BACKEND } from "./supabaseClient";
import { FileText, Trash2, ArrowLeft, Upload, Link, X, ChevronRight, Pencil } from "lucide-react";
import { leesBestand, bestandFout, schoon } from "./bestandTekst";

const MAX_DOC = 150000;
const BESTANDEN = ".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

// Wie wat mag, wordt afgedwongen in de database (supabase/028 tot en met 033). Houd deze lijst daaraan gelijk.
const GROEPEN = [
  { key: "beleid", label: "Beleid", uitleg: "Beleidsstukken en afspraken van de club.", rollen: ["coordinator"], lezen: ["trainer", "begeleider", "specialist"] },
  { key: "oefenstof", label: "Oefenstof", uitleg: "Oefeningen en trainingen.", rollen: ["coordinator", "trainer", "specialist"], lezen: ["begeleider"] },
  { key: "nhv", label: "NHV", uitleg: "Reglementen en materiaal van het Nederlands Handbal Verbond.", rollen: ["coordinator"], lezen: ["trainer", "begeleider", "specialist"] },
  { key: "specialisatie", label: "Specialisatie", uitleg: "Bijvoorbeeld kracht, voeding, herstel of sportpsychologie.", rollen: ["coordinator", "specialist"], lezen: ["trainer", "begeleider"] },
];

export default function Bronnen({ role, currentUserId, userName, onBack, flash }) {
  const zichtbaar = GROEPEN.filter((g) => g.rollen.includes(role) || g.lezen?.includes(role));
  const groepen = GROEPEN.filter((g) => g.rollen.includes(role)); // waar je aan mag toevoegen
  const [groep, setGroep] = useState(groepen.length === 1 ? groepen[0].key : "");
  const [uit, setUit] = useState([]); // uitgeklapte onderwerpen; standaard alles dicht
  const [open, setOpen] = useState(null); // { id, tekst } van het document dat je leest
  const [docs, setDocs] = useState(null);
  const [fout, setFout] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  const [leest, setLeest] = useState("");
  const [bewerk, setBewerk] = useState(null); // { id, title, content, category } tijdens bewerken
  const [melding, setMelding] = useState(null); // { fout, tekst } over het gekozen bestand

  async function laad() {
    const { data, error } = await supabase.from("club_documents").select("id,title,category,created_by,created_at").order("title");
    if (error) { setFout("Bronnen laden mislukt. Is SQL 028 al gedraaid in Supabase?"); setDocs([]); return; }
    setFout(""); setDocs(data);
  }
  useEffect(() => { if (BACKEND) laad(); }, []);

  async function kiesBestand(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setMelding(null);
    setLeest("bestand");
    try {
      const { tekst, letOp } = await leesBestand(f);
      neemOver(f.name.replace(/\.[^.]+$/, "").replace(/_+/g, " "), tekst, f.name, letOp);
    } catch (err) {
      setMelding({ fout: true, tekst: bestandFout(err) });
    } finally {
      setLeest("");
    }
  }
  function neemOver(titel, tekst, naam, letOp = "") {
    setContent(tekst);
    setTitle(titel.trim().slice(0, 200));
    setMelding({ fout: false, tekst: `${naam} is ingelezen. Controleer de tekst, vooral tabellen, en klik op Toevoegen. ${letOp}`.trim() });
  }
  async function haalGoogle() {
    setMelding(null);
    setLeest("google");
    const { data, error } = await supabase.functions.invoke("google-document", { body: { link: link.trim() } });
    setLeest("");
    if (error) {
      let tekst = error.context?.status === 404 ? "Google-links zijn nog niet aangezet in Supabase (functie google-document)." : "Google-links werken nu niet. Controleer je verbinding en probeer het opnieuw.";
      try { const b = await error.context.json(); if (b.error) tekst = b.error; } catch (e) { /* geen leesbaar antwoord */ }
      setMelding({ fout: true, tekst });
      return;
    }
    const tekst = schoon(data.tekst);
    if (!tekst) { setMelding({ fout: true, tekst: "In dit Google-bestand staat geen tekst." }); return; }
    neemOver(data.titel, tekst, data.titel || "Het Google-bestand", link.includes("/spreadsheets/") ? "Van een spreadsheet wordt één tabblad ingelezen." : "");
    setLink("");
  }
  async function bewaar() {
    setBusy(true);
    const { error } = await supabase.from("club_documents").insert({ category: groep, title: title.trim(), content: content.trim() });
    setBusy(false);
    if (error) { setFout("Opslaan mislukt: " + error.message); return; }
    setTitle(""); setContent(""); setMelding(null); flash("Document toegevoegd"); laad();
  }
  async function verwijder(d) {
    if (!window.confirm(`"${d.title}" verwijderen?`)) return;
    const { data, error } = await supabase.from("club_documents").delete().eq("id", d.id).select("id");
    if (!error && !data.length) { setFout("Je kunt alleen documenten verwijderen die je zelf hebt toegevoegd."); return; }
    if (error) { setFout("Verwijderen mislukt: " + error.message); return; }
    flash("Document verwijderd"); laad();
  }

  async function bewaarWijziging() {
    const nieuw = { title: bewerk.title.trim(), content: bewerk.content.trim(), category: bewerk.category };
    setBusy(true);
    const { data, error } = await supabase.from("club_documents").update(nieuw).eq("id", bewerk.id).select("id");
    setBusy(false);
    if (error) { setFout("Opslaan mislukt: " + error.message); return; }
    if (!data.length) { setFout("Je kunt alleen documenten bewerken die je zelf hebt toegevoegd. Is SQL 031 al gedraaid in Supabase?"); return; }
    setFout("");
    setBewerk(null);
    setOpen({ id: bewerk.id, tekst: nieuw.content });
    if (!uit.includes(nieuw.category)) setUit([...uit, nieuw.category]);
    flash("Document aangepast");
    laad();
  }

  async function lees(d) {
    setBewerk(null);
    if (open?.id === d.id) { setOpen(null); return; }
    setOpen({ id: d.id, tekst: null });
    const { data, error } = await supabase.from("club_documents").select("content").eq("id", d.id).single();
    setOpen((o) => (o?.id === d.id ? { id: d.id, tekst: error ? "Laden mislukt. Probeer het opnieuw." : data.content } : o));
  }

  if (!BACKEND) return <div className="p-4"><div className="bg-white rounded-xl border border-stone-200 p-4 text-sm text-slate-700">Bronnen werken niet in de demo. Log in op de echte app om documenten toe te voegen.</div></div>;

  const teLang = content.length > MAX_DOC;
  return (
    <div className="p-4 max-w-2xl mx-auto">
      {onBack && <button onClick={onBack} className="flex items-center gap-1 text-sm font-semibold text-orange-600 mb-3 py-1"><ArrowLeft size={16} /> Terug naar gesprek</button>}
      <div className="font-bold text-slate-900">Bronnen</div>
      <p className="text-sm text-stone-600 mb-3">De AI-assistent van de club gebruikt deze documenten. {groepen.length > 0 && "Zet er geen persoonsgegevens in en voeg alleen materiaal toe dat de club mag gebruiken."}</p>
      {fout && <div className="text-sm text-rose-700 bg-rose-50 rounded-lg p-3 mb-3">{fout}</div>}
      {docs === null && <div className="text-sm text-stone-500 mb-4">Laden…</div>}
      {docs && zichtbaar.map((g) => {
        const lijst = docs.filter((d) => d.category === g.key);
        const gekozen = lijst.find((d) => d.id === open?.id);
        const isUit = uit.includes(g.key);
        return (
          <section key={g.key} aria-label={g.label} className="mb-2">
            <h3>
              <button onClick={() => { setUit(isUit ? uit.filter((k) => k !== g.key) : [...uit, g.key]); if (isUit && gekozen) setOpen(null); }} aria-expanded={isUit} className="w-full flex items-center gap-2 bg-white border border-stone-200 rounded-xl px-3 py-3 text-left">
                <ChevronRight size={16} className={`text-orange-600 shrink-0 transition-transform ${isUit ? "rotate-90" : ""}`} />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-sm text-slate-900">{g.label}</span>
                  <span className="block text-xs text-stone-500">{g.uitleg}</span>
                </span>
                <span className="text-xs text-stone-500 shrink-0">{lijst.length}</span>
              </button>
            </h3>
            {isUit && <div className="pt-2">
            {lijst.length === 0 && <div className="text-sm text-stone-500">Nog geen documenten.</div>}
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1">
              {lijst.map((d) => (
                <button key={d.id} onClick={() => lees(d)} title={d.title} aria-label={d.title} aria-expanded={open?.id === d.id} className={`min-w-0 flex flex-col items-center gap-1 rounded-lg px-1 py-2 ${open?.id === d.id ? "bg-orange-100" : "hover:bg-stone-100"}`}>
                  <FileText size={26} strokeWidth={1.5} className="text-orange-600 shrink-0" />
                  <span lang="nl" className="w-full text-center text-[11px] leading-tight text-slate-700 line-clamp-2 break-words hyphens-auto">{d.title}</span>
                </button>
              ))}
            </div>
            {gekozen && (
              <div className="bg-white border border-orange-300 rounded-xl mt-2">
                <div className="flex items-start">
                  <div className="flex-1 min-w-0 px-3 py-2.5">
                    <div className="break-words text-sm font-semibold text-slate-900">{gekozen.title}</div>
                    <div className="text-xs text-stone-500">{[gekozen.created_by && userName(gekozen.created_by), new Date(gekozen.created_at).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ")}</div>
                  </div>
                  {(role === "coordinator" || gekozen.created_by === currentUserId) && !bewerk && open.tekst !== null && <button onClick={() => setBewerk({ id: gekozen.id, title: gekozen.title, content: open.tekst, category: gekozen.category })} aria-label={`${gekozen.title} bewerken`} className="text-stone-500 p-3"><Pencil size={16} /></button>}
                  {(role === "coordinator" || gekozen.created_by === currentUserId) && !bewerk && <button onClick={() => verwijder(gekozen)} aria-label={`${gekozen.title} verwijderen`} className="text-stone-500 p-3"><Trash2 size={16} /></button>}
                  <button onClick={() => { setOpen(null); setBewerk(null); }} aria-label="Sluiten" className="text-stone-500 p-3"><X size={16} /></button>
                </div>
                {bewerk?.id === gekozen.id ? (
                  <div className="border-t border-stone-100 p-3 space-y-2">
                    <input aria-label="Titel" maxLength={200} className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm" value={bewerk.title} onChange={(e) => setBewerk({ ...bewerk, title: e.target.value })} />
                    {GROEPEN.filter((x) => x.rollen.includes(role)).length > 1 && (
                      <div role="group" aria-label="Onderwerp" className="flex flex-wrap gap-1.5">
                        {GROEPEN.filter((x) => x.rollen.includes(role)).map((x) => <button key={x.key} type="button" aria-pressed={bewerk.category === x.key} onClick={() => setBewerk({ ...bewerk, category: x.key })} className={`text-xs font-semibold px-3 py-2 rounded-full border ${bewerk.category === x.key ? "bg-orange-600 text-white border-orange-600" : "bg-white text-stone-600 border-stone-300"}`}>{x.label}</button>)}
                      </div>
                    )}
                    <textarea aria-label="Tekst" rows={12} className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm" value={bewerk.content} onChange={(e) => setBewerk({ ...bewerk, content: e.target.value })} />
                    {bewerk.content.length > MAX_DOC && <div className="text-xs text-rose-700">Deze tekst is te lang (maximaal 150.000 tekens).</div>}
                    <div className="flex gap-2">
                      <button onClick={() => setBewerk(null)} className="flex-1 border border-stone-300 text-slate-700 font-semibold text-sm py-2.5 rounded-lg">Annuleren</button>
                      <button disabled={busy || !bewerk.title.trim() || !bewerk.content.trim() || bewerk.content.length > MAX_DOC || !GROEPEN.find((x) => x.key === bewerk.category)?.rollen.includes(role)} onClick={bewaarWijziging} className="flex-1 bg-orange-600 text-white font-semibold text-sm py-2.5 rounded-lg disabled:opacity-40">{busy ? "Opslaan…" : "Opslaan"}</button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-stone-100 px-3 py-2.5 text-sm text-slate-700 whitespace-pre-wrap break-words max-h-96 overflow-y-auto">{open.tekst === null ? "Laden…" : open.tekst}</div>
                )}
              </div>
            )}
            </div>}
          </section>
        );
      })}
      {groepen.length > 0 && <div className="bg-white border border-stone-200 rounded-xl p-3">
        <div className="font-semibold text-sm text-slate-900 mb-2">Document toevoegen</div>
        {groepen.length > 1 && (
          <div role="group" aria-label="Groep" className="flex flex-wrap gap-1.5 mb-3">
            {groepen.map((g) => <button key={g.key} type="button" aria-pressed={groep === g.key} onClick={() => setGroep(g.key)} className={`text-xs font-semibold px-3 py-2 rounded-full border ${groep === g.key ? "bg-orange-600 text-white border-orange-600" : "bg-white text-stone-600 border-stone-300"}`}>{g.label}</button>)}
          </div>
        )}
        <label className={`flex items-center justify-center gap-2 border border-dashed border-orange-300 rounded-lg py-3 text-sm font-semibold text-orange-600 focus-within:ring-2 focus-within:ring-orange-500 ${leest || busy ? "opacity-50" : "cursor-pointer"}`}>
          <Upload size={16} /> {leest ? "Bezig met lezen…" : "Kies een PDF, Word- of tekstbestand"}
          <input type="file" accept={BESTANDEN} disabled={!!leest || busy} onChange={kiesBestand} className="sr-only" />
        </label>
        <div className="flex gap-2 mt-2">
          <input aria-label="Google-link" type="url" inputMode="url" className="flex-1 min-w-0 border border-stone-300 rounded-lg px-3 py-2 text-sm" placeholder="Of plak een Google-link" value={link} onChange={(e) => setLink(e.target.value)} />
          <button type="button" disabled={!!leest || busy || !link.trim()} onClick={haalGoogle} className="shrink-0 border border-orange-300 text-orange-600 font-semibold text-sm px-3 rounded-lg flex items-center gap-1.5 disabled:opacity-40"><Link size={14} /> Ophalen</button>
        </div>
        <div className="text-[11px] text-stone-500 mt-1">Google Documenten, Spreadsheets of Presentaties, gedeeld met "Iedereen met de link".</div>
        {melding && <div role={melding.fout ? "alert" : "status"} className={`text-sm rounded-lg p-3 mt-2 ${melding.fout ? "text-rose-700 bg-rose-50" : "text-slate-700 bg-orange-50"}`}>{melding.tekst}</div>}
        <div className="text-xs text-stone-500 my-2">Of vul het zelf in:</div>
        <input aria-label="Titel" className="w-full border border-stone-300 rounded-lg px-3 py-2 mb-2 text-sm" placeholder="Titel" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea aria-label="Tekst" rows={8} className="w-full border border-stone-300 rounded-lg px-3 py-2 mb-2 text-sm" placeholder="Plak hier de tekst" value={content} onChange={(e) => setContent(e.target.value)} />
        {teLang && <div className="text-xs text-rose-700 mb-1">Deze tekst is te lang. Splits hem op in stukken van maximaal 150.000 tekens.</div>}
        {!groep && content.trim() && <div className="text-xs text-stone-600 mb-2">Kies hierboven eerst in welke groep dit document hoort.</div>}
        <button disabled={busy || !!leest || teLang || !groep || !title.trim() || !content.trim()} onClick={bewaar} className="w-full bg-orange-600 text-white font-semibold text-sm py-2.5 rounded-lg disabled:opacity-40">{busy ? "Opslaan…" : groep ? `Toevoegen aan ${GROEPEN.find((g) => g.key === groep).label}` : "Toevoegen"}</button>
      </div>}
    </div>
  );
}
