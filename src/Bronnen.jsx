import React, { useState, useEffect } from "react";
import { supabase, BACKEND } from "./supabaseClient";
import { FileText, Trash2, ArrowLeft, Upload } from "lucide-react";
import { leesPdf, pdfFout } from "./pdfTekst";

const MAX_DOC = 150000;

// Wie wat mag, wordt afgedwongen in de database (supabase/028_bronnen.sql). Houd deze lijst daaraan gelijk.
const GROEPEN = [
  { key: "beleid", label: "Beleid", uitleg: "Beleidsstukken en afspraken van de club.", rollen: ["coordinator"] },
  { key: "oefenstof", label: "Oefenstof", uitleg: "Oefeningen en trainingen.", rollen: ["coordinator", "trainer", "specialist"] },
  { key: "specialisatie", label: "Specialisatie", uitleg: "Bijvoorbeeld kracht, voeding, herstel of sportpsychologie.", rollen: ["coordinator", "specialist"] },
];

export default function Bronnen({ role, currentUserId, userName, onBack, flash }) {
  const groepen = GROEPEN.filter((g) => g.rollen.includes(role));
  const [groep, setGroep] = useState(groepen.length === 1 ? groepen[0].key : "");
  const [open, setOpen] = useState(null); // { id, tekst } van het document dat je leest
  const [docs, setDocs] = useState(null);
  const [fout, setFout] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [leest, setLeest] = useState(false);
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
    setLeest(true);
    try {
      let tekst;
      if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
        const pdf = await leesPdf(f);
        if (!pdf.tekst) {
          setMelding({ fout: true, tekst: "In deze PDF staat geen leesbare tekst. Waarschijnlijk is het een scan. Gebruik het originele document of plak de tekst zelf." });
          return;
        }
        tekst = pdf.tekst;
        const overgeslagen = pdf.leeg ? ` Let op: op ${pdf.leeg} van de ${pdf.aantal} pagina's is geen tekst gevonden, bijvoorbeeld omdat het een afbeelding is.` : "";
        setMelding({ fout: false, tekst: `${f.name} is ingelezen. Controleer de tekst, vooral tabellen, en klik op Toevoegen.${overgeslagen}` });
      } else {
        tekst = (await f.text()).replace(/\u0000/g, "");
      }
      setContent(tekst);
      setTitle(f.name.replace(/\.[^.]+$/, "").replace(/_+/g, " ").slice(0, 200));
    } catch (err) {
      setMelding({ fout: true, tekst: pdfFout(err) });
    } finally {
      setLeest(false);
    }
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

  async function lees(d) {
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
      <p className="text-sm text-stone-600 mb-3">De AI-assistent van de club gebruikt deze documenten. Zet er geen persoonsgegevens in en voeg alleen materiaal toe dat de club mag gebruiken.</p>
      {fout && <div className="text-sm text-rose-700 bg-rose-50 rounded-lg p-3 mb-3">{fout}</div>}
      {docs === null && <div className="text-sm text-stone-500 mb-4">Laden…</div>}
      {docs && groepen.map((g) => {
        const lijst = docs.filter((d) => d.category === g.key);
        return (
          <section key={g.key} aria-label={g.label} className="mb-5">
            <div className="flex items-baseline justify-between">
              <h3 className="font-semibold text-sm text-slate-900">{g.label}</h3>
              <span className="text-xs text-stone-500">{lijst.length} {lijst.length === 1 ? "document" : "documenten"}</span>
            </div>
            <div className="text-xs text-stone-500 mb-2">{g.uitleg}</div>
            <div className="space-y-2">
              {lijst.length === 0 && <div className="text-sm text-stone-500 border border-dashed border-stone-300 rounded-xl px-3 py-2.5">Nog geen documenten.</div>}
              {lijst.map((d) => (
                <div key={d.id} className="bg-white border border-stone-200 rounded-xl">
                  <div className="flex items-center">
                    <button onClick={() => lees(d)} aria-expanded={open?.id === d.id} className="flex-1 min-w-0 flex items-center gap-2 text-left pl-3 py-2.5">
                      <FileText size={16} className="text-orange-600 shrink-0" />
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold text-slate-900">{d.title}</span>
                        <span className="block text-xs text-stone-500">{[d.created_by && userName(d.created_by), new Date(d.created_at).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ")}</span>
                      </span>
                    </button>
                    {(role === "coordinator" || d.created_by === currentUserId) && <button onClick={() => verwijder(d)} aria-label={`${d.title} verwijderen`} className="text-stone-500 p-3"><Trash2 size={16} /></button>}
                  </div>
                  {open?.id === d.id && <div className="border-t border-stone-100 px-3 py-2.5 text-sm text-slate-700 whitespace-pre-wrap break-words max-h-96 overflow-y-auto">{open.tekst === null ? "Laden…" : open.tekst}</div>}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      <div className="bg-white border border-stone-200 rounded-xl p-3">
        <div className="font-semibold text-sm text-slate-900 mb-2">Document toevoegen</div>
        {groepen.length > 1 && (
          <div role="group" aria-label="Groep" className="flex flex-wrap gap-1.5 mb-3">
            {groepen.map((g) => <button key={g.key} type="button" aria-pressed={groep === g.key} onClick={() => setGroep(g.key)} className={`text-xs font-semibold px-3 py-2 rounded-full border ${groep === g.key ? "bg-orange-600 text-white border-orange-600" : "bg-white text-stone-600 border-stone-300"}`}>{g.label}</button>)}
          </div>
        )}
        <label className={`flex items-center justify-center gap-2 border border-dashed border-orange-300 rounded-lg py-3 text-sm font-semibold text-orange-600 focus-within:ring-2 focus-within:ring-orange-500 ${leest || busy ? "opacity-50" : "cursor-pointer"}`}>
          <Upload size={16} /> {leest ? "Bestand lezen…" : "Kies een PDF of tekstbestand"}
          <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" disabled={leest || busy} onChange={kiesBestand} className="sr-only" />
        </label>
        {melding && <div role={melding.fout ? "alert" : "status"} className={`text-sm rounded-lg p-3 mt-2 ${melding.fout ? "text-rose-700 bg-rose-50" : "text-slate-700 bg-orange-50"}`}>{melding.tekst}</div>}
        <div className="text-xs text-stone-500 my-2">Of vul het zelf in:</div>
        <input aria-label="Titel" className="w-full border border-stone-300 rounded-lg px-3 py-2 mb-2 text-sm" placeholder="Titel" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea aria-label="Tekst" rows={8} className="w-full border border-stone-300 rounded-lg px-3 py-2 mb-2 text-sm" placeholder="Plak hier de tekst, bijvoorbeeld uit Word" value={content} onChange={(e) => setContent(e.target.value)} />
        {teLang && <div className="text-xs text-rose-700 mb-1">Deze tekst is te lang. Splits hem op in stukken van maximaal 150.000 tekens.</div>}
        {!groep && content.trim() && <div className="text-xs text-stone-600 mb-2">Kies hierboven eerst in welke groep dit document hoort.</div>}
        <button disabled={busy || leest || teLang || !groep || !title.trim() || !content.trim()} onClick={bewaar} className="w-full bg-orange-600 text-white font-semibold text-sm py-2.5 rounded-lg disabled:opacity-40">{busy ? "Opslaan…" : groep ? `Toevoegen aan ${GROEPEN.find((g) => g.key === groep).label}` : "Toevoegen"}</button>
      </div>
    </div>
  );
}
