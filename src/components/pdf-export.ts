// Turns the on-screen A4 sheet into a PDF: render it to an image at true A4 size, place it on A4 pages,
// then save (web) or open the share sheet (native app).
export async function exportDocumentPdf(filename: string): Promise<void> {
  const sheet = document.querySelector<HTMLElement>(".print-sheet > .a4");
  if (!sheet) throw new Error("document not ready");
  await document.fonts?.ready;

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const canvas = await html2canvas(sheet, {
    scale: 2,
    backgroundColor: "#ffffff",
    useCORS: true,
    windowWidth: 1200,
    onclone: (clone) => {
      // The preview scales the sheet to fit the screen; undo that so the PDF is a true 210mm page.
      const wrap = clone.querySelector<HTMLElement>(".print-sheet");
      const el = clone.querySelector<HTMLElement>(".print-sheet > .a4");
      if (wrap) wrap.style.cssText = "position:static;width:210mm;max-width:none;aspect-ratio:auto;overflow:visible;box-shadow:none;container-type:normal";
      if (el) el.style.cssText = "position:static;width:210mm;min-height:297mm;transform:none;margin:0";
    },
  });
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
}
