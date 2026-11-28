"use client";
import { dailyRange, scheduleDate, scheduleTime, type PublicMeeting } from "@/lib/public-schedule";

export async function downloadDailySchedule(day: string, meetings: PublicMeeting[]) {
  const { jsPDF } = await import("jspdf");
  await document.fonts.ready;
  const range = dailyRange(day);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const W = 794, H = 1123, M = 40, bottom = 1047;
  const widths = [142, 250, 322], xs = [M, M+142, M+392];
  const canvas = document.createElement("canvas");
  canvas.width = W * 3; canvas.height = H * 3;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("PDF rendering unavailable");
  const ctx: CanvasRenderingContext2D = context;
  ctx.scale(3, 3);
  const font = (size: number, bold = false) => { ctx.font = `${bold ? "bold " : ""}${size}px Arial, 'Noto Sans Sinhala', sans-serif`; };
  const text = (value: string, x: number, y: number, color = "#222225") => { ctx.fillStyle = color; ctx.fillText(value, x, y); };
  function wrap(value: string, width: number): string[] {
    const lines: string[] = [];
    for (const paragraph of value.split(/\r?\n/)) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        const combined = line ? `${line} ${word}` : word;
        if (ctx.measureText(combined).width <= width) { line = combined; continue; }
        if (line) lines.push(line);
        line = "";
        if (ctx.measureText(word).width <= width) { line = word; continue; }
        for (const char of Array.from(word)) {
          if (line && ctx.measureText(line + char).width > width) { lines.push(line); line = ""; }
          line += char;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  const logo = new Image();
  let logoReady = false;
  await new Promise<void>((resolve) => { logo.onload = () => { logoReady = true; resolve(); }; logo.onerror = () => resolve(); logo.src = "/kelly-felder-meetspace.png"; });
  const generated = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(new Date());
  let page = 0, y = 0;
  function startPage() {
    page++;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = "#222225"; ctx.fillRect(M, M, 250, 45);
    if (logoReady) ctx.drawImage(logo, M+14, M+10, 222, 25);
    else { font(20,true); text("KELLY FELDER", M+15, M+30,"#ffffff"); }
    font(12,true); text("MEETSPACE  /  ROOM RESERVATIONS", M, 108, "#616166");
    ctx.font = "bold 36px Georgia, serif"; text("Daily Meeting Schedule", M, 156);
    font(21,true); text(scheduleDate(range.start), M, 190);
    font(15); text("Main Meeting Room  •  2nd Ground Floor", M, 218);
    font(13); text("Booking hours: 08:00 AM – 06:00 PM  |  Sri Lanka time (UTC+05:30)", M, 242, "#5b5b60");
    font(11); text("* Reservation continues outside the selected date.", M, 257, "#606065");
    font(13,true); text(`${meetings.length} reservation${meetings.length === 1 ? "" : "s"}`, W-M-125, 218);
    ctx.fillStyle = "#303034"; ctx.fillRect(M, 264, W-2*M, 38);
    font(14,true); ["TIME", "MEETING / ORGANIZER", "AGENDA"].forEach((label,i) => text(label, xs[i]+10, 288,"#ffffff"));
    y = 302;
  }
  function finishPage() {
    ctx.strokeStyle = "#c9c9cd"; ctx.beginPath(); ctx.moveTo(M, 1061); ctx.lineTo(W-M, 1061); ctx.stroke();
    font(12); text(`Generated: ${generated} (Sri Lanka)  •  Schedule may change after printing.`, M, 1080, "#606065");
    font(12,true); text(`Page ${page}`, W-M-58, 1100, "#606065");
    if (page > 1) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 210, 297, undefined, "FAST");
  }
  startPage();
  font(15);
  if (!meetings.length) { text("No reservations reported for this date.", M+14, y+34); }
  for (let i=0; i<meetings.length; i++) {
    font(15);
    const meeting = meetings[i];
    const startsBefore = Date.parse(meeting.start) < Date.parse(range.start);
    const endsAfter = Date.parse(meeting.end) > Date.parse(range.end);
    const columns = [
      [startsBefore ? "12:00 AM*" : scheduleTime(meeting.start), "to", endsAfter ? "Midnight*" : Date.parse(meeting.end) === Date.parse(range.end) ? "Midnight" : scheduleTime(meeting.end)],
      [...wrap(meeting.title, widths[1]-20), "", ...wrap(`By: ${meeting.organizer}`, widths[1]-20), ...wrap(`Dept: ${meeting.department}`, widths[1]-20)],
      wrap(meeting.agenda || "No public agenda provided.", widths[2]-20),
    ];
    let offset = 0;
    const length = Math.max(...columns.map(col => col.length));
    while (offset < length) {
      if (bottom-y < 60) { finishPage(); startPage(); }
      font(15);
      const take = Math.min(length-offset, Math.floor((bottom-y-22)/20));
      const height = take*20+22;
      ctx.fillStyle = i%2 ? "#f4f4f5" : "#ffffff"; ctx.fillRect(M,y,W-2*M,height);
      ctx.strokeStyle = "#d4d4d7"; ctx.strokeRect(M,y,W-2*M,height);
      columns.forEach((col,j) => {
        if (j) { ctx.beginPath(); ctx.moveTo(xs[j],y); ctx.lineTo(xs[j],y+height); ctx.stroke(); }
        const visible = col.slice(offset,offset+take);
        if (j === 0 && offset > 0 && !visible.length) text("Continued", xs[j]+10, y+24, "#606065");
        visible.forEach((line,k) => text(line,xs[j]+10,y+24+k*20));
      });
      y += height; offset += take;
    }
    
  }
  finishPage();
  pdf.save(`Kelly-Felder-Daily-Schedule-${day}.pdf`);
}