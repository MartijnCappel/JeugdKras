// Haalt de tekst uit een PDF, in de browser zelf. Het bestand wordt nergens naartoe gestuurd.
// De PDF-bibliotheek is groot en wordt daarom pas geladen als iemand echt een PDF kiest.
export async function leesPdf(file) {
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

export function pdfFout(e) {
  if (e && e.name === "PasswordException") return "Deze PDF is beveiligd met een wachtwoord. Sla hem zonder wachtwoord op en probeer het opnieuw.";
  if (e && e.name === "InvalidPDFException") return "Dit bestand is beschadigd of geen echte PDF.";
  return "De PDF kon niet worden gelezen. Probeer het opnieuw, of plak de tekst zelf.";
}
