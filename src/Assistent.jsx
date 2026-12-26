import React, { useState, useEffect, useRef } from "react";
import { supabase, BACKEND } from "./supabaseClient";
import { Sparkles, Send, FileText, Calendar, Plus, Copy, Check, ClipboardList, Pencil, ExternalLink, BookOpen } from "lucide-react";
import Bronnen from "./Bronnen";
import { PlanForm } from "./Trainingopzetten";

const BIBLIOTHEEK_URL = "https://muse.ai/s/oefeningenbibliotheek-jeugdhandbal-xvu6xwxcxrqxri4b/RcQR1lFGJWavrjvuJewoRnqdFCaQha2eKlWAH9Fvo1s";

const VOORBEELDEN = [
  "Wat zegt ons beleid over speeltijd?",
  "Maak een trainingsopzet van 60 minuten voor 14 spelers onder 13, over schieten uit de opbouw",
  "Zet elke dinsdag om 18:00 een training in de agenda",
  "Maak een krachtschema voor de jeugd zonder materiaal",
  "Schrijf een WhatsApp-bericht aan de ouders over het vervoer naar het toernooi",
  "Maak een speelschema voor 8 teams op 2 velden, start 10:00",
];

// Wat de assistent van eerdere beurten terugkrijgt, inclusief voorstellen, zodat "maak hem korter" werkt.
function toApi(m) {
  let content = m.text;
  (m.agenda || []).forEach((t) => {
    content += `\n\n[Klaargezet voor de agenda: ${t.name}, ${t.type}, ${t.date || "geen datum"} ${t.time || ""}, ${t.duration} minuten, ${t.location || "geen locatie"}, teams: ${t.teams.join(", ") || "geen"}${t.weeks ? `, ${t.weeks} weken` : ""}${t.klaar ? "; door de gebruiker toegevoegd" : ""}]\n${t.notes}`;
  });
  (m.schemas || []).forEach((x) => {
    content += `\n\n[Klaargezet schema: ${x.name}, ${x.type}, teams: ${x.teams.join(", ") || "geen"}${x.klaar ? "; door de gebruiker opgeslagen" : ""}]\n${x.description}\n${x.items.map((o) => `- ${o.label}: ${o.hint}`).join("\n")}`;
  });
  (m.opzetten || []).forEach((o) => {
    content += `\n\n[Klaargezette trainingsopzet: ${o.title}${o.klaar ? "; door de gebruiker opgeslagen" : ""}]\nDoel: ${o.goal}\n${o.parts.map((p) => `- ${p.title} (${p.duration} min): ${p.explanation}\n  Coachpunten: ${p.coachPoints}`).join("\n")}`;
  });
  if (m.schema) content += `\n\n[Getoond speelschema, einde ${m.schema.eindtijd}]\n` + schemaTekst(m.schema);
  return { role: m.role, content: content.slice(0, 20000) };
}

function schemaTekst(s) {
  return s.wedstrijden.map((w) => `${w.tijd} veld ${w.veld} (${w.poule}): ${w.thuis} - ${w.uit}`).join("\n");
}

async function foutTekst(error) {
  try {
    const body = await error.context.json();
    if (body && body.error) return body.error;
  } catch (e) { /* geen leesbaar antwoord */ }
  if (error.context && error.context.status === 404) return "De assistent is nog niet aangezet in Supabase.";
  return "De assistent is niet bereikbaar. Controleer je verbinding en probeer het opnieuw.";
}

function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((s, i) => (s.startsWith("**") && s.endsWith("**") && s.length > 4 ? <strong key={i}>{s.slice(2, -2)}</strong> : s));
}

function Tekst({ text }) {
  return (
    <div className="space-y-1.5">
      {text.split("\n").filter((l) => l.trim()).map((l, i) => {
        const kop = l.match(/^#{1,4}\s+(.*)/);
        if (kop) return <div key={i} className="font-bold pt-1">{inline(kop[1])}</div>;
        const punt = l.match(/^\s*(?:[-*•]|(\d+[.)]))\s+(.*)/);
        if (punt) return <div key={i} className="flex gap-2"><span className="shrink-0">{punt[1] || "•"}</span><span className="min-w-0">{inline(punt[2])}</span></div>;
        return <p key={i}>{inline(l.replace(/^_(.*)_$/, "$1"))}</p>;
      })}
    </div>
  );
}

function datumTekst(iso) {
  return new Date(iso + "T12:00:00").toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "long" });
}

function Uitklap({ text }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const lang = text.length > 400 || text.split("\n").length > 8;
  return (
    <div className="mt-2">
      <div className={`text-sm text-slate-700 whitespace-pre-wrap break-words ${lang && !open ? "max-h-40 overflow-hidden" : ""}`}>{text}</div>
      {lang && <button onClick={() => setOpen(!open)} className="text-xs font-semibold text-orange-600 py-1">{open ? "Minder tonen" : "Alles tonen"}</button>}
    </div>
  );
}

const KNOP = "flex-1 font-semibold text-sm py-2.5 rounded-lg flex items-center justify-center gap-2";
const KNOP_VOL = `${KNOP} bg-orange-600 text-white`;
const KNOP_LEEG = `${KNOP} border border-stone-300 text-slate-700`;

// Trainingen en wedstrijden die de assistent klaarzet. Pas na een tik op de knop komen ze in de agenda.
function AgendaKaart({ alleenEigen, items, resolveTeams, inAgenda, onAdd, onEdit }) {
  const rijen = items.map((t, i) => ({ t, i, ...resolveTeams(t.teams), klaar: t.klaar || inAgenda(t), compleet: !!(t.date && t.time && t.location) }));
  const open = rijen.filter((r) => !r.klaar && r.compleet);
  return (
    <div className="mt-2 space-y-2">
      {rijen.map(({ t, i, playerIds, trainerIds, klaar, compleet }) => (
        <div key={i} className="bg-white rounded-xl border border-orange-300 p-3">
          <div className="font-bold text-sm text-slate-900 break-words">{t.name}</div>
          <div className="text-xs text-stone-600">{t.type} · {t.duration} min{t.maxParticipants ? ` · max. ${t.maxParticipants}` : ""}</div>
          <div className="text-xs text-stone-600">
            {t.date ? datumTekst(t.date) : "Nog geen datum"} · {t.time || "nog geen tijd"} · {t.location || "nog geen locatie"}{t.weeks ? ` · ${t.weeks} weken achter elkaar` : ""}
          </div>
          <div className="text-xs text-stone-600">{t.teams.length ? `${t.teams.join(", ")}: ${playerIds.length} ${alleenEigen ? "aan jou gekoppelde " : ""}spelers, ${trainerIds.length} staf` : "Nog niemand ingedeeld"}</div>
          <Uitklap text={t.notes} />
          {klaar ? (
            <div className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5 mt-3"><Check size={16} /> Staat in de agenda</div>
          ) : (
            <div className="flex gap-2 mt-3">
              <button onClick={() => onEdit(i)} className={compleet ? KNOP_LEEG : KNOP_VOL}><Pencil size={16} /> {compleet ? "Aanpassen" : "Aanvullen en inplannen"}</button>
              {compleet && <button onClick={() => onAdd([t])} className={KNOP_VOL}><Calendar size={16} /> Toevoegen</button>}
            </div>
          )}
        </div>
      ))}
      {open.length > 1 && <button onClick={() => onAdd(open.map((r) => r.t))} className={`${KNOP_VOL} w-full`}><Calendar size={16} /> Alle {open.length} toevoegen aan de agenda</button>}
      {rijen.some((r) => !r.klaar) && <div className="text-[11px] text-stone-500">Ingedeelde spelers en staf zien het direct in hun agenda, met de uitwerking.</div>}
    </div>
  );
}

function opzetTekst(o) {
  return [o.title, o.goal && `Doel: ${o.goal}`, o.age && `Leeftijd: ${o.age}`, o.space && `Ruimte: ${o.space}`, o.material && `Materiaal: ${o.material}`, "",
    ...o.parts.flatMap((p, i) => [`${i + 1}. ${p.title} (${p.duration} min)`, p.goal && `Doel: ${p.goal}`, p.explanation, p.coachPoints && `Coachingspunten:\n${p.coachPoints}`, ""]),
    o.coachPoints && `Algemene coachingspunten:\n${o.coachPoints}`].filter((x) => x !== undefined && x !== false && x !== null).join("\n").trim();
}

function OpzetKaart({ opzet, magOpslaan, onBewaar, onInplannen, flash }) {
  const [open, setOpen] = useState(null);
  const totaal = opzet.parts.reduce((n, p) => n + (Number(p.duration) || 0), 0);
  async function kopieer() {
    try { await navigator.clipboard.writeText(opzetTekst(opzet)); flash("Trainingsopzet gekopieerd"); }
    catch (e) { flash("Kopiëren lukt niet in deze browser"); }
  }
  return (
    <div className="bg-white rounded-xl border border-orange-300 p-3 mt-2">
      <div className="text-[11px] font-semibold uppercase text-orange-600">Trainingsopzet</div>
      <div className="font-bold text-sm text-slate-900 break-words">{opzet.title}</div>
      <div className="text-xs text-stone-600">{[opzet.age, `${totaal} min`, `${opzet.parts.length} onderdelen`, opzet.space].filter(Boolean).join(" · ")}</div>
      {opzet.goal && <p className="text-sm text-slate-700 mt-2 break-words">{opzet.goal}</p>}
      {opzet.material && <p className="text-xs text-stone-600 mt-1 break-words"><strong>Materiaal:</strong> {opzet.material}</p>}
      <div className="mt-2 space-y-1">
        {opzet.parts.map((p, i) => (
          <div key={p.id} className="border border-stone-200 rounded-lg">
            <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="w-full flex items-center gap-2 px-2.5 py-2 text-left">
              <span className="flex-1 min-w-0 text-sm font-semibold text-slate-900 break-words">{i + 1}. {p.title}</span>
              <span className="text-xs text-stone-500 shrink-0">{p.duration} min</span>
            </button>
            {open === i && (
              <div className="px-2.5 pb-2.5 text-sm text-slate-700 space-y-1.5 break-words">
                {p.goal && <p><strong>Doel:</strong> {p.goal}</p>}
                <p className="whitespace-pre-wrap">{p.explanation}</p>
                {p.coachPoints && <div><strong>Coachingspunten</strong><div className="whitespace-pre-wrap">{p.coachPoints}</div></div>}
              </div>
            )}
          </div>
        ))}
      </div>
      {opzet.coachPoints && <div className="text-sm text-slate-700 mt-2 break-words"><strong>Algemene coachingspunten</strong><div className="whitespace-pre-wrap">{opzet.coachPoints}</div></div>}
      {opzet.klaar ? (
        <div className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5 mt-3"><Check size={16} /> Bewaard bij Trainingopzetten</div>
      ) : (
        <div className="flex gap-2 mt-3">
          <button onClick={kopieer} className={KNOP_LEEG}><Copy size={16} /> Kopieer</button>
          {magOpslaan && <button onClick={onBewaar} className={KNOP_VOL}><ClipboardList size={16} /> Controleren en bewaren</button>}
        </div>
      )}
      <button onClick={onInplannen} className="w-full text-xs font-semibold text-orange-600 flex items-center justify-center gap-1 pt-2.5"><Calendar size={14} /> Ook in de agenda zetten</button>
      {!magOpslaan && <div className="text-[11px] text-stone-500">Alleen trainers en de coördinator kunnen opzetten bewaren. Kopieer hem om hem te delen.</div>}
    </div>
  );
}

function SchemaVoorstel({ schema, typeLabel, aantal, onEdit }) {
  return (
    <div className="bg-white rounded-xl border border-orange-300 p-3 mt-2">
      <div className="font-bold text-sm text-slate-900 break-words">{schema.name}</div>
      <div className="text-xs text-stone-600">{typeLabel}{schema.endDate ? ` · tot ${datumTekst(schema.endDate)}` : ""} · {schema.teams.length ? `${schema.teams.join(", ")}: ${aantal} spelers` : "nog niemand gekozen"}</div>
      <p className="text-sm text-slate-700 whitespace-pre-wrap break-words mt-2">{schema.description}</p>
      <ul className="text-sm text-slate-700 mt-2 space-y-1.5">
        {schema.items.map((o) => <li key={o.id} className="break-words"><strong>{o.label}</strong>{o.hint ? `: ${o.hint}` : ""}</li>)}
      </ul>
      {schema.klaar ? (
        <div className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5 mt-3"><Check size={16} /> Opgeslagen bij Schema's</div>
      ) : (
        <button onClick={onEdit} className={`${KNOP_VOL} w-full mt-3`}><ClipboardList size={16} /> Controleren en opslaan</button>
      )}
    </div>
  );
}

function SchemaKaart({ schema, flash }) {
  async function kopieer() {
    try { await navigator.clipboard.writeText(schemaTekst(schema)); flash("Speelschema gekopieerd"); }
    catch (e) { flash("Kopiëren lukt niet in deze browser"); }
  }
  return (
    <div className="bg-white rounded-xl border border-orange-300 p-3 mt-2">
      <div className="flex items-center justify-between mb-2">
        <div>
          <div className="font-bold text-sm text-slate-900">Speelschema</div>
          <div className="text-xs text-stone-500">{schema.wedstrijden.length} wedstrijden · klaar om {schema.eindtijd}</div>
        </div>
        <button onClick={kopieer} className="text-orange-600 text-xs font-semibold flex items-center gap-1 py-2"><Copy size={14} /> Kopieer</button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-slate-700">
          <thead><tr className="text-left text-stone-500">{["Tijd", "Veld", "Poule", "Wedstrijd"].map((h) => <th key={h} className="font-semibold py-1 pr-3">{h}</th>)}</tr></thead>
          <tbody>
            {schema.wedstrijden.map((w, i) => (
              <tr key={i} className="border-t border-stone-100">
                <td className="py-1.5 pr-3 tabular-nums">{w.tijd}</td><td className="pr-3">{w.veld}</td><td className="pr-3">{w.poule}</td><td>{w.thuis} – {w.uit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Het gesprek staat in de app zelf (chat/setChat), zodat het blijft staan als je van tabblad wisselt. Het wordt niet opgeslagen.
export default function Assistent({ role, onSavePlan, chat, setChat, flash, currentUserId, userName, teams, locations, schemaTypes, resolveTeams, inAgenda, onAddTrainings, onEditTraining, onEditSchema }) {
  const [text, setText] = useState("");
  const [bronnen, setBronnen] = useState(false);
  const [opzetForm, setOpzetForm] = useState(null); // { form, mi, k }: trainingsopzet controleren en bewaren
  const end = useRef(null);
  const laatsteVraag = useRef(null);
  const laatsteIndex = chat.messages.map((m) => m.role).lastIndexOf("user");
  const { messages, busy, error } = chat;
  const alleenEigen = role === "trainer" || role === "begeleider"; // zien alleen hun gekoppelde spelers

  useEffect(() => {
    if (!messages.length) return;
    // Na een antwoord: begin bij de laatste vraag, zodat je van boven naar beneden leest.
    if (!busy && !error) laatsteVraag.current?.scrollIntoView({ block: "start" });
    else end.current?.scrollIntoView({ block: "end" });
  }, [messages.length, busy, error, bronnen]);

  async function vraag(list) {
    const id = chat.id;
    // Na uitloggen of "nieuw gesprek" hoort een laat antwoord niet meer in beeld te komen.
    const update = (fn) => setChat((c) => (c.id === id ? fn(c) : c));
    update((c) => ({ ...c, messages: list, busy: true, error: "" }));
    const { data, error: err } = await supabase.functions.invoke("assistent", { body: { messages: list.slice(-20).map(toApi), context: { teams, locaties: locations, rol: role } } });
    if (err) { const msg = await foutTekst(err); update((c) => ({ ...c, busy: false, error: msg })); return; }
    update((c) => ({ ...c, busy: false, messages: [...list, { role: "assistant", text: data.text, agenda: data.agenda || (data.training ? [{ teams: [], ...data.training }] : []), schemas: data.schemas || [], opzetten: data.opzetten || [], schema: data.schema, specialisten: data.specialisten || [], gecontroleerd: !!data.gecontroleerd }] }));
  }
  // Na opslaan via het formulier: kaart op "klaar" zetten, zodat iets niet dubbel wordt toegevoegd.
  function zetKlaar(mi, soort, i) {
    const id = chat.id;
    setChat((c) => (c.id !== id ? c : { ...c, messages: c.messages.map((m, x) => (x !== mi ? m : { ...m, [soort]: m[soort].map((v, y) => (y === i ? { ...v, klaar: true } : v)) })) }));
  }
  function stuur(t) {
    const schoon = t.trim();
    if (!schoon || busy) return;
    // Een mislukte vraag zonder antwoord wordt vervangen door de nieuwe.
    const basis = messages.length && messages[messages.length - 1].role === "user" ? messages.slice(0, -1) : messages;
    setText("");
    vraag([...basis, { role: "user", text: schoon }]);
  }

  if (!BACKEND) {
    return (
      <div className="p-4"><div className="bg-white rounded-xl border border-stone-200 p-4 text-sm text-slate-700">
        <div className="font-bold text-slate-900 mb-1">Assistent</div>
        De assistent helpt met clubbeleid, trainingen en toernooien. In de demo werkt hij niet; log in op de echte app om hem te gebruiken.
      </div></div>
    );
  }
  if (bronnen) return <Bronnen role={role} currentUserId={currentUserId} userName={userName} onBack={() => setBronnen(false)} flash={flash} />;

  return (
    <div className="min-h-full flex flex-col max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <div className="flex items-center gap-4">
          <button onClick={() => setBronnen(true)} className="text-xs font-semibold text-orange-600 flex items-center gap-1 py-2"><FileText size={14} /> Bronnen</button>
          <a href={BIBLIOTHEEK_URL} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-orange-600 flex items-center gap-1 py-2"><BookOpen size={14} /> Oefeningenbibliotheek</a>
        </div>
        {messages.length > 0 && <button onClick={() => setChat(nieuwGesprek())} className="text-xs font-semibold text-orange-600 flex items-center gap-1 py-2"><Plus size={14} /> Nieuw gesprek</button>}
      </div>
      <div className="flex-1 p-4 space-y-3">
        {messages.length === 0 && (
          <div className="bg-white rounded-xl border border-stone-200 p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-orange-100 text-orange-700 rounded-lg p-2"><Sparkles size={20} /></div>
              <div className="font-bold text-slate-900">Hoi, ik ben Joost. Waar kan ik mee helpen?</div>
            </div>
            <p className="text-sm text-slate-700 mb-3">Ik ben Joost, de AI-assistent van de staf. Joost mag het weten! Ik overleg waar nodig met Trix (training), Kris (kracht), Vicky (voeding), Mex (mentaal), Bert (beleid), Nel (NHV) en Max (teammanager). Wat ik voorstel, zet ik voor je klaar. Ik kan fouten maken, dus controleer alles voordat je het toevoegt.</p>
            <div className="space-y-2">
              {VOORBEELDEN.map((v) => <button key={v} onClick={() => stuur(v)} className="w-full text-left text-sm border border-stone-200 rounded-lg px-3 py-2.5 text-slate-700 hover:bg-stone-50">{v}</button>)}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} ref={i === laatsteIndex ? laatsteVraag : undefined} className={m.role === "user" ? "flex justify-end" : ""}>
            <div className={`rounded-xl px-3 py-2 text-sm break-words ${m.role === "user" ? "bg-orange-100 text-slate-900 max-w-[85%] whitespace-pre-wrap" : "bg-white border border-stone-200 text-slate-800"}`}>
              {m.role === "user" ? m.text : <>{(m.specialisten?.length > 0 || m.gecontroleerd) && <div className="text-[11px] font-semibold text-orange-700 mb-1">{[m.specialisten?.length > 0 && `Overlegd met ${m.specialisten.join(", ")}`, m.gecontroleerd && "Gecontroleerd door Bert"].filter(Boolean).join(" · ")}</div>}<Tekst text={m.text} /></>}
            </div>
            {m.agenda?.length > 0 && <AgendaKaart alleenEigen={alleenEigen} items={m.agenda} resolveTeams={resolveTeams} inAgenda={inAgenda} onAdd={onAddTrainings} onEdit={(k) => onEditTraining(m.agenda[k], () => zetKlaar(i, "agenda", k))} />}
            {(m.opzetten || []).map((o, k) => (
              <OpzetKaart key={"o" + k} opzet={o} flash={flash} magOpslaan={!!onSavePlan}
                onBewaar={() => setOpzetForm({ form: o, mi: i, k })}
                onInplannen={() => stuur(`Zet de trainingsopzet "${o.title}" in de agenda, met een korte beschrijving.`)} />
            ))}
            {(m.schemas || []).map((x, k) => (
              <SchemaVoorstel key={k} schema={x} typeLabel={schemaTypes[x.type] || x.type} aantal={resolveTeams(x.teams).playerIds.length} onEdit={() => onEditSchema(x, () => zetKlaar(i, "schemas", k))} />
            ))}
            {m.schema && <SchemaKaart schema={m.schema} flash={flash} />}
          </div>
        ))}
        {busy && <div role="status" className="text-sm text-stone-500">Joost denkt na…</div>}
        {error && (
          <div role="alert" className="text-sm text-rose-700 bg-rose-50 rounded-lg p-3">
            {error} <button onClick={() => vraag(messages)} className="font-semibold underline">Opnieuw proberen</button>
          </div>
        )}
        {opzetForm && (
          <PlanForm initial={{ ...opzetForm.form, klaar: undefined }} onClose={() => setOpzetForm(null)}
            onSave={async (f) => { const { klaar, ...rest } = f; if (await onSavePlan(rest)) { zetKlaar(opzetForm.mi, "opzetten", opzetForm.k); setOpzetForm(null); } }} />
        )}
        <div ref={end} />
      </div>
      <div className="sticky bottom-0 bg-stone-50 border-t border-stone-200 px-4 pt-3 pb-2">
        <div className="flex gap-2 items-end">
          <textarea
            aria-label="Je vraag" rows={2} maxLength={8000}
            className="flex-1 border border-stone-300 rounded-xl px-3 py-2 text-sm resize-none bg-white"
            placeholder="Stel je vraag" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); stuur(text); } }}
          />
          <button aria-label="Verstuur" disabled={busy || !text.trim()} onClick={() => stuur(text)} className="bg-orange-600 text-white w-11 h-11 rounded-full flex items-center justify-center shrink-0 disabled:opacity-40"><Send size={18} /></button>
        </div>
        <div className="text-[11px] text-stone-500 mt-1.5">Noem geen namen of medische gegevens van spelers.</div>
      </div>
    </div>
  );
}

export function nieuwGesprek() {
  return { id: Math.random(), messages: [], busy: false, error: "" };
}
