// Turns the on-screen document into an A4 PDF. The page is loaded in a hidden desktop-width iframe so the
// phone layout never leaks into the PDF, then rendered to an image and placed on A4 pages.
export async function exportDocumentPdf(path: string, filename: string): Promise<void> {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;left:-10000px;top:0;width:900px;height:1400px;border:0;visibility:hidden";
  iframe.src = path;
  document.body.appendChild(iframe);
  try {
    await new Promise<void>((resolve, reject) => {
      iframe.onload = () => resolve();
      setTimeout(() => reject(new Error("timeout")), 20_000);
    });
    const doc = iframe.contentDocument;
    if (!doc) throw new Error("no document");
    // The slip page streams in behind a Suspense fallback: wait for the real sheet.
    let sheet: HTMLElement | null = null;
    for (let i = 0; i < 80 && !sheet; i++) {
      sheet = doc.querySelector<HTMLElement>(".print-sheet > .a4");
      if (!sheet) await new Promise((r) => setTimeout(r, 250));
    }
    if (!sheet) throw new Error("document not ready");
    await doc.fonts?.ready;
    // Render at natural A4 size (no preview scaling).
    sheet.style.transform = "none";
    sheet.style.position = "static";
    sheet.style.width = "210mm";
    sheet.style.minHeight = "297mm";

    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
    const canvas = await html2canvas(sheet, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
    const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
    const pageW = 210, pageH = 297;
    const imgH = (canvas.height * pageW) / canvas.width;
    const img = canvas.toDataURL("image/jpeg", 0.92);
    let y = 0;
    do {
      if (y > 0) pdf.addPage();
      pdf.addImage(img, "JPEG", 0, -y, pageW, imgH);
      y += pageH;
    } while (y < imgH - 1);

    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
      const data = pdf.output("datauristring").split(",")[1];
      const saved = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache });
      await Share.share({ title: filename, url: saved.uri, dialogTitle: "บันทึก / ส่งเอกสาร" });
    } else {
      pdf.save(filename);
    }
  } finally {
    iframe.remove();
  }
}
