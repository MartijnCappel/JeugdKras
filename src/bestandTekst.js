// Haalt de tekst uit een gekozen bestand, in de browser zelf. Het bestand wordt nergens naartoe gestuurd.
// De bibliotheken voor PDF en Word zijn groot en worden pas geladen als iemand zo'n bestand kiest.

export const schoon = (t) => t.replace(/[\u0000\ufeff]/g, "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

// Een melding die je zo aan de gebruiker kunt tonen.
class BestandFout extends Error {}

// Geeft { tekst, letOp } terug, of gooit een fout. Kijkt naar de inhoud, want de naam of het type klopt niet altijd.
export async function leesBestand(file) {
  if (/\.g(doc|sheet|slides)$/i.test(file.name)) throw new BestandFout("Dit is alleen een snelkoppeling naar Google. Plak de link van het document in het veld hieronder.");
  const kop = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const begin = String.fromCharCode(...kop);
  if (begin.includes("%PDF-") || /\.pdf$/i.test(file.name)) {
    const pdf = await leesPdf(file);
    if (!pdf.tekst) throw new BestandFout("In deze PDF staat geen leesbare tekst. Waarschijnlijk is het een scan. Gebruik het originele document of plak de tekst zelf.");
    return { tekst: pdf.tekst, letOp: pdf.leeg ? `Let op: op ${pdf.leeg} van de ${pdf.aantal} pagina's is geen tekst gevonden, bijvoorbeeld omdat het een afbeelding is.` : "" };
  }
  if (begin.startsWith("\u00d0\u00cf\u0011\u00e0")) throw new BestandFout("Dit is een oud Office-bestand of een Word-bestand met een wachtwoord. Open het in Word, sla het op als .docx zonder wachtwoord en kies het opnieuw.");
  if (begin.startsWith("PK")) {
    if (!/\.docx$/i.test(file.name) && !file.type.includes("wordprocessingml")) throw new BestandFout("Dit soort bestand kan niet worden gelezen. Kies een PDF, Word-bestand (.docx) of tekstbestand.");
    const mod = await import("mammoth/mammoth.browser.min.js");
    let value;
    try { ({ value } = await (mod.default || mod).extractRawText({ arrayBuffer: await file.arrayBuffer() })); }
    catch (e) { throw new BestandFout("Dit Word-bestand is beschadigd of kan niet worden gelezen."); }
    const tekst = schoon(value);
    if (!tekst) throw new BestandFout("In dit Word-bestand staat geen leesbare tekst. Misschien bestaat het uit afbeeldingen.");
    return { tekst, letOp: "" };
  }
  if (kop.includes(0)) throw new BestandFout("Dit soort bestand kan niet worden gelezen. Kies een PDF, Word-bestand (.docx) of tekstbestand.");
  const tekst = schoon(await file.text());
  if (!tekst) throw new BestandFout("Dit bestand is leeg.");
  return { tekst, letOp: "" };
}

export function bestandFout(e) {
  if (e instanceof BestandFout) return e.message;
  if (e && e.name === "PasswordException") return "Deze PDF is beveiligd met een wachtwoord. Sla hem zonder wachtwoord op en probeer het opnieuw.";
  if (e && e.name === "InvalidPDFException") return "Dit bestand is beschadigd of geen echte PDF.";
  return "Het bestand kon niet worden geopend. Staat het in Google Drive, plak dan de link hieronder of download het eerst als Word of PDF.";
}

async function leesPdf(file) {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const taak = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await taak.promise;
    const paginas = [];
    let leeg = 0;
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      const tekst = items
        .map((it) => (it.str || "") + (it.hasEOL ? "\n" : ""))
        .join("")
        .replace(/\u0000/g, "")
        .replace(/[ \t\u00a0]+/g, " ")
        .replace(/ ?\n ?/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (tekst) paginas.push(tekst);
      else leeg++;
    }
    return { tekst: paginas.join("\n\n"), aantal: pdf.numPages, leeg };
  } finally {
    taak.destroy();
  }
}
