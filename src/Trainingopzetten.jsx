// Trainingopzetten: opgeslagen trainingsopzetten (titel, doel, onderdelen, coachingspunten) met feedback.
import React, { useState } from "react";
import { Search, Plus, X, ChevronRight, Trash2, Pencil, UserCheck, ClipboardList, Hand, Route, Dumbbell, Brain, Shield, Crosshair } from "lucide-react";

const SCORE_EMOJI = { 1: "😞", 2: "🙁", 3: "😐", 4: "🙂", 5: "😄" };
export const PLAN_CATEGORIES = [
  { key: "techniek", label: "Techniek", short: "Techniek", sub: "Balvaardigheid & aanvallende techniek", icon: Hand },
  { key: "tactiek", label: "Tactiek", short: "Tactiek", sub: "Aanvallend spelinzicht & besluitvorming", icon: Route },
  { key: "fysiek", label: "Fysiek & Motoriek", short: "Fysiek", sub: "Atletisch vermogen", icon: Dumbbell },
  { key: "mentaal", label: "Mentaal & Sociaal-Emotioneel", short: "Mentaal", sub: "Karakter & teamgedrag", icon: Brain },
  { key: "verdediging", label: "Verdediging", short: "Verdedig.", sub: "Individueel, team & positietaak", icon: Shield },
  { key: "positie", label: "Positiespecifiek", short: "Positie", sub: "Aanvallende en vakspecifieke kerntaken", icon: Crosshair },
];
// Het icoon wordt bepaald door de eerst gekozen categorie
const planIcon = (cats) => (PLAN_CATEGORIES.find((c) => (cats || []).includes(c.key)) || { icon: ClipboardList }).icon;
const catLabel = (k) => PLAN_CATEGORIES.find((c) => c.key === k)?.label || k;
const newPartId = () => "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const emptyPart = () => ({ id: newPartId(), title: "", duration: "", goal: "", explanation: "", coachPoints: "" });
const emptyPlan = () => ({ title: "", goal: "", age: "", space: "", material: "", parts: [emptyPart()], coachPoints: "", categories: [] });
const fullName = (users, id) => { const u = users.find((x) => x.id === id); return u ? `${u.firstName} ${u.lastName}` : "onbekend"; };
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" }) : "");

function Collapsible({ title, right, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-stone-200 rounded-lg overflow-hidden mb-2 bg-white">
      <button type="button" onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-2 px-3 py-2 bg-stone-50 text-left">
        <ChevronRight size={15} className={`text-orange-500 shrink-0 transition-transform ${open ? "rotate-90" : ""}`} />
        <span className="flex-1 min-w-0 text-sm font-semibold text-slate-900 truncate">{title}</span>
        {right && <span className="text-xs text-stone-500 shrink-0">{right}</span>}
      </button>
      {open && <div className="px-3 py-2 space-y-2">{children}</div>}
    </div>
  );
}

const Field = ({ label, children }) => (
  <label className="block">
    <span className="text-[11px] font-semibold text-stone-500">{label}</span>
    {children}
  </label>
);
const inputCls = "w-full border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white";

function ReadBlock({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-[10px] uppercase font-semibold text-stone-400">{label}</div>
      <div className="text-sm text-slate-800 whitespace-pre-wrap">{value}</div>
    </div>
  );
}

export function PlanForm({ initial, onClose, onSave }) {
  const [f, setF] = useState(initial || emptyPlan());
  const upd = (patch) => setF((x) => ({ ...x, ...patch }));
  const updPart = (id, patch) => setF((x) => ({ ...x, parts: x.parts.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  const canSave = f.title.trim().length > 0;
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-4 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <div className="font-bold text-slate-900">{initial?.id ? "Trainingopzet bewerken" : "Nieuwe trainingopzet"}</div>
          <button onClick={onClose} aria-label="Sluiten"><X size={18} /></button>
        </div>
        <div className="space-y-2 mb-3">
          <Field label="Titel"><input className={inputCls} value={f.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Doel"><textarea rows={2} className={inputCls} value={f.goal} onChange={(e) => upd({ goal: e.target.value })} /></Field>
          <div>
            <span className="text-[11px] font-semibold text-stone-500">Categorieën</span>
            <div className="grid grid-cols-6 gap-1 mt-1">
              {PLAN_CATEGORIES.map((c) => {
                const on = (f.categories || []).includes(c.key);
                const Ic = c.icon;
                return (
                  <button type="button" key={c.key} title={`${c.label} – ${c.sub}`} aria-label={c.label} aria-pressed={on}
                    onClick={() => upd({ categories: on ? f.categories.filter((k) => k !== c.key) : [...(f.categories || []), c.key] })}
                    className={`flex flex-col items-center gap-0.5 rounded-lg border py-1.5 px-0.5 min-w-0 ${on ? "border-orange-500 bg-orange-50 text-orange-600" : "border-stone-200 bg-white text-stone-400"}`}>
                    <Ic size={18} />
                    <span className="text-[8.5px] leading-none font-semibold w-full truncate text-center">{c.short || c.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="text-[10.5px] text-stone-400 mt-1 min-h-[14px]">
              {(f.categories || []).length ? (f.categories || []).map(catLabel).join(", ") : "Tik op een pictogram om een categorie te kiezen. Het eerste bepaalt het icoon."}
            </div>
          </div>
          <Field label="Leeftijd"><input className={inputCls} placeholder="Bijv. 12-14 jaar" value={f.age} onChange={(e) => upd({ age: e.target.value })} /></Field>
          <Field label="Ruimte"><input className={inputCls} placeholder="Bijv. halve zaal" value={f.space} onChange={(e) => upd({ space: e.target.value })} /></Field>
          <Field label="Materiaal"><textarea rows={2} className={inputCls} value={f.material} onChange={(e) => upd({ material: e.target.value })} /></Field>
        </div>

        <div className="text-xs font-semibold text-stone-500 mb-1">Onderdelen</div>
        {f.parts.map((p, i) => (
          <Collapsible key={p.id} defaultOpen={!p.title} title={`Onderdeel ${i + 1}${p.title ? ` – ${p.title}` : ""}`} right={p.duration ? `${p.duration} min` : ""}>
            <div className="flex gap-2">
              <div className="flex-1 min-w-0"><Field label="Titel"><input className={inputCls} value={p.title} onChange={(e) => updPart(p.id, { title: e.target.value })} /></Field></div>
              <div className="w-24"><Field label="Duur (min)"><input type="number" min="0" className={inputCls} value={p.duration} onChange={(e) => updPart(p.id, { duration: e.target.value })} /></Field></div>
            </div>
            <Field label="Doel"><textarea rows={2} className={inputCls} value={p.goal} onChange={(e) => updPart(p.id, { goal: e.target.value })} /></Field>
            <Field label="Uitleg"><textarea rows={3} className={inputCls} value={p.explanation} onChange={(e) => updPart(p.id, { explanation: e.target.value })} /></Field>
            <Field label="Coachingspunten"><textarea rows={3} className={inputCls} value={p.coachPoints} onChange={(e) => updPart(p.id, { coachPoints: e.target.value })} /></Field>
            {f.parts.length > 1 && (
              <button type="button" onClick={() => setF((x) => ({ ...x, parts: x.parts.filter((q) => q.id !== p.id) }))} className="text-xs font-semibold text-rose-600 flex items-center gap-1"><Trash2 size={13} /> Onderdeel verwijderen</button>
            )}
          </Collapsible>
        ))}
        <button type="button" onClick={() => setF((x) => ({ ...x, parts: [...x.parts, emptyPart()] }))} className="text-xs font-semibold text-orange-600 flex items-center gap-1 mb-3"><Plus size={14} /> Onderdeel toevoegen</button>

        <Field label="Overall coachingspunten"><textarea rows={3} className={inputCls + " mb-3"} value={f.coachPoints} onChange={(e) => upd({ coachPoints: e.target.value })} /></Field>

        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 border border-stone-300 text-stone-700 font-semibold text-sm py-2.5 rounded-lg">Annuleren</button>
          <button disabled={!canSave} onClick={() => onSave({ ...f, title: f.title.trim() })} className="flex-1 bg-orange-600 disabled:bg-stone-300 text-white font-semibold text-sm py-2.5 rounded-lg">Opslaan</button>
        </div>
      </div>
    </div>
  );
}

function PlanDetail({ plan, feedback, users, currentUser, isCoordinator, onClose, onEdit, onDelete, onAssign, onFeedback }) {
  const [score, setScore] = useState(0);
  const [text, setText] = useState("");
  const mine = (plan.assignedTo || []).includes(currentUser.id);
  const canManage = isCoordinator || plan.createdBy === currentUser.id;
  const total = plan.parts.reduce((n, p) => n + (Number(p.duration) || 0), 0);
  const avg = feedback.length ? (feedback.reduce((n, x) => n + x.score, 0) / feedback.length).toFixed(1) : null;
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-4 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2 mb-1">
          <div className="text-lg font-bold text-slate-900">{plan.title}</div>
          <button onClick={onClose} aria-label="Sluiten" className="shrink-0"><X size={18} /></button>
        </div>
        <div className="text-xs text-stone-500 mb-3">
          Door {fullName(users, plan.createdBy)} · {fmtDate(plan.createdAt)}{total ? ` · ${total} min` : ""}
          {plan.assignedTo?.length ? ` · getagd: ${plan.assignedTo.map((id) => fullName(users, id)).join(", ")}` : ""}
        </div>
        <div className="space-y-2 mb-3">
          <ReadBlock label="Doel" value={plan.goal} />
          {plan.categories?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {plan.categories.map((k) => <span key={k} className="text-[11px] font-semibold bg-orange-50 text-orange-700 rounded-full px-2 py-0.5">{catLabel(k)}</span>)}
            </div>
          )}
          <ReadBlock label="Leeftijd" value={plan.age} />
          <ReadBlock label="Ruimte" value={plan.space} />
          <ReadBlock label="Materiaal" value={plan.material} />
        </div>
        {plan.parts.map((p, i) => (
          <Collapsible key={p.id} title={`${i + 1}. ${p.title || "Onderdeel"}`} right={p.duration ? `${p.duration} min` : ""}>
            <ReadBlock label="Doel" value={p.goal} />
            <ReadBlock label="Uitleg" value={p.explanation} />
            <ReadBlock label="Coachingspunten" value={p.coachPoints} />
            {!p.goal && !p.explanation && !p.coachPoints && <div className="text-xs text-stone-400">Geen uitleg ingevuld.</div>}
          </Collapsible>
        ))}
        {plan.coachPoints && (
          <Collapsible title="Overall coachingspunten"><div className="text-sm text-slate-800 whitespace-pre-wrap">{plan.coachPoints}</div></Collapsible>
        )}

        <div className="flex flex-wrap gap-2 my-3">
          <button onClick={() => onAssign(plan.id, !mine)} className={`text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 ${mine ? "bg-orange-600 text-white" : "bg-orange-50 text-orange-700"}`}>
            <UserCheck size={14} /> {mine ? "Aan mij toegewezen (intrekken)" : "Aan mij toewijzen"}
          </button>
          {canManage && <button onClick={() => onEdit(plan)} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-stone-100 text-stone-700 flex items-center gap-1"><Pencil size={13} /> Bewerken</button>}
          {canManage && <button onClick={() => { if (confirm("Deze trainingopzet permanent verwijderen?")) onDelete(plan.id); }} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 flex items-center gap-1"><Trash2 size={13} /> Verwijderen</button>}
        </div>

        <div className="border-t border-stone-200 pt-3">
          <div className="font-bold text-slate-900 mb-1 text-sm">Feedback op deze training {avg && <span className="text-xs font-normal text-stone-500">· gemiddeld {avg} ({feedback.length}×)</span>}</div>
          {feedback.length === 0 && <div className="text-xs text-stone-400 mb-2">Nog geen feedback.</div>}
          <div className="space-y-2 mb-3">
            {feedback.map((x) => (
              <div key={x.id} className="bg-stone-50 rounded-lg p-2 text-sm">
                <div className="text-xs text-stone-500">{SCORE_EMOJI[x.score]} {x.score}/5 · {fullName(users, x.userId)} · {fmtDate(x.at)}</div>
                {x.text && <div className="text-slate-800 whitespace-pre-wrap">{x.text}</div>}
              </div>
            ))}
          </div>
          <div className="flex gap-1.5 mb-2">
            {[1, 2, 3, 4, 5].map((v) => (
              <button key={v} onClick={() => setScore(v)} aria-label={`Score ${v}`} className={`flex-1 rounded-lg py-2 text-xl border-2 ${score === v ? "border-slate-900 bg-orange-50" : "border-transparent bg-stone-100 opacity-60"}`}>{SCORE_EMOJI[v]}</button>
            ))}
          </div>
          <textarea rows={2} className={inputCls + " mb-2"} placeholder="Feedback op de training (optioneel)" value={text} onChange={(e) => setText(e.target.value)} />
          <button disabled={!score} onClick={() => { onFeedback(plan.id, score, text.trim()); setScore(0); setText(""); }} className="w-full bg-orange-600 disabled:bg-stone-300 text-white font-semibold text-sm py-2 rounded-lg">Feedback geven</button>
        </div>
      </div>
    </div>
  );
}

export default function Trainingopzetten({ plans, feedback, users, currentUser, isCoordinator, onSave, onDelete, onAssign, onFeedback }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("mijn"); // mijn = aan mij getagd, alle
  const [openId, setOpenId] = useState(null);
  const [form, setForm] = useState(null); // null | { initial }
  const shown = plans
    .filter((p) => mode === "alle" || (p.assignedTo || []).includes(currentUser.id))
    .filter((p) => !q.trim() || [p.title, p.goal, p.age, ...(p.categories || []).map(catLabel)].some((v) => String(v || "").toLowerCase().includes(q.trim().toLowerCase())))
    .slice()
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const current = plans.find((p) => p.id === openId);
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-2">
        <button onClick={() => setOpen((v) => !v)} className="font-bold text-slate-900 flex items-center gap-1">
          Trainingopzetten <span className="text-xs font-normal text-stone-400">({plans.length})</span>
          <ChevronRight size={16} className={`text-orange-500 transition-transform ${open ? "rotate-90" : ""}`} />
        </button>
        <button onClick={() => { setOpen(true); setForm({ initial: null }); }} className="text-orange-600 flex items-center gap-1 text-xs font-semibold"><Plus size={14} /> Nieuw</button>
      </div>
      {open && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="flex bg-stone-100 rounded-full p-0.5 shrink-0">
              {[["mijn", "Getagd"], ["alle", "Alles"]].map(([k, l]) => (
                <button key={k} onClick={() => setMode(k)} className={`text-[11px] font-semibold px-2.5 py-1 rounded-full transition-colors ${mode === k ? "bg-white text-orange-600 shadow-sm" : "text-stone-500"}`}>{l}</button>
              ))}
            </div>
            <div className="relative flex-1 min-w-0">
              <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-stone-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek op titel, doel, leeftijd" className="w-full border border-stone-300 rounded-full pl-6 pr-2 py-1 text-[11px] bg-white" />
            </div>
          </div>
          {shown.length === 0 && <div className="text-sm text-stone-400">{q.trim() ? "Niets gevonden." : mode === "mijn" ? "Geen trainingopzetten aan jou getagd." : "Nog geen trainingopzetten."}</div>}
          <div className="grid grid-cols-4 gap-x-2 gap-y-3">
            {shown.map((p) => {
              const fb = feedback.filter((x) => x.planId === p.id);
              const avg = fb.length ? (fb.reduce((n, x) => n + x.score, 0) / fb.length).toFixed(1) : null;
              return (
                <button key={p.id} onClick={() => setOpenId(p.id)} className="flex flex-col items-center text-center min-w-0" title={p.title}>
                  <div className="relative w-12 h-12 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600">
                    {React.createElement(planIcon(p.categories), { size: 22 })}
                    {avg && <span className="absolute -top-1 -right-1 bg-white border border-stone-200 rounded-full text-[9px] font-semibold text-stone-600 px-1">★{avg}</span>}
                  </div>
                  <div className="text-[10px] leading-tight text-slate-700 mt-1 w-full line-clamp-2 break-words">{p.title}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {current && (
        <PlanDetail
          plan={current} feedback={feedback.filter((x) => x.planId === current.id)} users={users} currentUser={currentUser} isCoordinator={isCoordinator}
          onClose={() => setOpenId(null)} onAssign={onAssign} onFeedback={onFeedback}
          onEdit={(p) => { setOpenId(null); setForm({ initial: p }); }}
          onDelete={(id) => { setOpenId(null); onDelete(id); }}
        />
      )}
      {form && (
        <PlanForm initial={form.initial} onClose={() => setForm(null)} onSave={(f) => { onSave(f); setForm(null); }} />
      )}
    </div>
  );
}
