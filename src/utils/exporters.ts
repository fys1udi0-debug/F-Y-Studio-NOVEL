import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { Language, NovelProject, Scene } from '../types/novel';
import { buildVisibleGraphEdges } from './storyGraph';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(title: string): string {
  return (title || 'project')
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'project';
}

export function exportProjectToJson(project: NovelProject): void {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, `${safeSlug(project.title)}_backup.json`);
}

export function buildScriptPlainText(project: NovelProject, lang: Language): string {
  const lines: string[] = [];
  const isUk = lang === 'uk';
  lines.push(`${project.title.toUpperCase()}`);
  if (project.subtitle) lines.push(project.subtitle);
  if (project.author) lines.push(`${isUk ? 'Автор' : 'Author'}: ${project.author}`);
  if (project.genre) lines.push(`${isUk ? 'Жанр' : 'Genre'}: ${project.genre}`);
  lines.push('='.repeat(64));
  lines.push('');

  const charMap = new Map(project.characters.map((c) => [c.id, `${c.firstName} ${c.lastName}`.trim()]));
  const locMap = new Map(project.locations.map((l) => [l.id, l.name]));
  const sceneMap = new Map(project.scenes.map((s) => [s.id, s]));

  for (const ep of [...project.episodes].sort((a, b) => a.number - b.number)) {
    lines.push(`### ${ep.title} ###`);
    if (ep.description) lines.push(ep.description);
    lines.push('');

    const epScenes = project.scenes
      .filter((s) => s.episodeId === ep.id)
      .sort((a, b) => a.sceneNumber.localeCompare(b.sceneNumber, undefined, { numeric: true }));

    for (const sc of epScenes) {
      lines.push(`[${isUk ? 'СЦЕНА' : 'SCENE'} ${sc.sceneNumber}] ${sc.title}${sc.isEnding ? ` (${sc.endingTitle || (isUk ? 'Фінал' : 'Ending')})` : ''}`);
      if (sc.locationId && locMap.has(sc.locationId)) {
        lines.push(`${isUk ? 'Локація' : 'Location'}: ${locMap.get(sc.locationId)}`);
      }
      if (sc.characterIds.length > 0) {
        const names = sc.characterIds.map((id) => charMap.get(id)).filter(Boolean).join(', ');
        if (names) lines.push(`${isUk ? 'Персонажі' : 'Characters'}: ${names}`);
      }
      if (sc.summary) lines.push(`${isUk ? 'Опис' : 'Summary'}: ${sc.summary}`);
      if (sc.bodyText) {
        lines.push('');
        lines.push(sc.bodyText);
      }
      if (sc.dialogues.length > 0) {
        lines.push('');
        for (const d of sc.dialogues) {
          const emo = d.emotion ? ` (${d.emotion})` : '';
          lines.push(`  ${d.characterName}${emo}: "${d.line}"`);
          if (d.authorComment) lines.push(`    [Коментар: ${d.authorComment}]`);
        }
      }
      if (sc.audioCues.length > 0) {
        lines.push(`${isUk ? 'Звук' : 'Audio'}: ${sc.audioCues.map((a) => `${a.title}${a.comment ? ` (${a.comment})` : ''}`).join('; ')}`);
      }
      if (sc.choices.length > 0) {
        lines.push('');
        lines.push(`${isUk ? 'Варіанти вибору' : 'Choices'}:`);
        for (const ch of sc.choices) {
          const target = ch.targetSceneId ? sceneMap.get(ch.targetSceneId) : null;
          const targetStr = target ? `→ ${isUk ? 'Сцена' : 'Scene'} ${target.sceneNumber}: ${target.title}` : `→ [${isUk ? 'Не прив’язано' : 'Unlinked'}]`;
          lines.push(`  * ${ch.label}: ${ch.text} ${targetStr}`);
        }
      }
      if (sc.authorNotes) {
        lines.push(`${isUk ? 'Нотатки автора' : 'Author notes'}: ${sc.authorNotes}`);
      }
      lines.push('-'.repeat(48));
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function exportScriptToTxt(project: NovelProject, lang: Language): void {
  const content = buildScriptPlainText(project, lang);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, `${safeSlug(project.title)}_script.txt`);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function exportScriptToDocx(project: NovelProject, lang: Language): Promise<void> {
  const text = buildScriptPlainText(project, lang);
  const paragraphs = text.split('\n').map((line) => {
    const isHeading = line.startsWith('### ') || line.startsWith('[СЦЕНА') || line.startsWith('[SCENE');
    const safe = escapeXml(line);
    if (isHeading) {
      return `<w:p><w:r><w:rPr><w:b/><w:sz w:val="26"/></w:rPr><w:t xml:space="preserve">${safe}</w:t></w:r></w:p>`;
    }
    return `<w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${safe}</w:t></w:r></w:p>`;
  });

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.join('\n    ')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.folder('_rels')?.file('.rels', relsXml);
  zip.folder('word')?.file('document.xml', documentXml);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  triggerBlobDownload(blob, `${safeSlug(project.title)}_script.docx`);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const result: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      result.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) result.push(line);
  return result;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportStoryMapToPdf(
  project: NovelProject,
  scenesToExport: Scene[],
  lang: Language
): Promise<void> {
  const scenes = scenesToExport.length > 0 ? scenesToExport : project.scenes;
  if (scenes.length === 0) return;

  const pad = 100;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of scenes) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x + s.width);
    maxY = Math.max(maxY, s.y + s.height);
  }

  const worldW = Math.max(1200, maxX - minX + pad * 2);
  const worldH = Math.max(800, maxY - minY + pad * 2 + 80);
  const scale = Math.min(2, 3200 / Math.max(worldW, worldH));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(worldW * scale);
  canvas.height = Math.round(worldH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.fillStyle = '#0f1217';
  ctx.fillRect(0, 0, worldW, worldH);

  // Header strip
  ctx.fillStyle = '#f4f4f5';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${project.title} — ${lang === 'uk' ? 'Карта сюжету' : 'Story Map'}`, 40, 48);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '14px "DM Sans", sans-serif';
  ctx.fillText(
    `${scenes.length} ${lang === 'uk' ? 'сцен' : 'scenes'} · ${project.episodes.length} ${lang === 'uk' ? 'епізодів' : 'episodes'}`,
    40,
    72
  );

  const offsetX = -minX + pad;
  const offsetY = -minY + pad + 60;

  ctx.save();
  ctx.translate(offsetX, offsetY);

  // Draw group frames
  for (const grp of project.sceneGroups) {
    ctx.strokeStyle = grp.color || '#e5a93c';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(grp.x, grp.y, grp.width, grp.height);
    ctx.setLineDash([]);
    ctx.fillStyle = '#e4e4e7';
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(grp.title, grp.x + 12, grp.y + 22);
  }

  // Draw edges
  const edges = buildVisibleGraphEdges(scenes);
  for (const edge of edges) {
    ctx.strokeStyle = edge.isKeyDecision ? '#e5a93c' : '#64748b';
    ctx.lineWidth = edge.isKeyDecision ? 2.8 : 2;
    ctx.beginPath();
    const dx = Math.abs(edge.endX - edge.startX);
    const pull = Math.max(70, Math.min(240, dx * 0.5));
    let c1x = edge.startX + pull;
    let c1y = edge.startY;
    let c2x = edge.endX - pull;
    let c2y = edge.endY;
    if (edge.endX < edge.startX - 20) {
      const vOff = edge.endY >= edge.startY ? 90 : -90;
      c1x = edge.startX + 110;
      c1y = edge.startY + vOff;
      c2x = edge.endX - 110;
      c2y = edge.endY + vOff;
    }
    ctx.moveTo(edge.startX, edge.startY);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, edge.endX, edge.endY);
    ctx.stroke();

    // Arrowhead
    ctx.fillStyle = edge.isKeyDecision ? '#e5a93c' : '#64748b';
    ctx.beginPath();
    ctx.moveTo(edge.endX, edge.endY);
    ctx.lineTo(edge.endX - 10, edge.endY - 5);
    ctx.lineTo(edge.endX - 10, edge.endY + 5);
    ctx.closePath();
    ctx.fill();

    // Choice label box
    const labelTxt = `${edge.label}: ${edge.text}`.slice(0, 32);
    ctx.font = '11px "DM Sans", sans-serif';
    const w = ctx.measureText(labelTxt).width + 14;
    ctx.fillStyle = '#181c24';
    ctx.strokeStyle = edge.isKeyDecision ? '#e5a93c' : '#334155';
    ctx.lineWidth = 1;
    ctx.fillRect(edge.labelX - w / 2, edge.labelY - 11, w, 20);
    ctx.strokeRect(edge.labelX - w / 2, edge.labelY - 11, w, 20);
    ctx.fillStyle = '#e4e4e7';
    ctx.fillText(labelTxt, edge.labelX - w / 2 + 7, edge.labelY + 3);
  }

  // Preload location images
  const locMap = new Map(project.locations.map((l) => [l.id, l]));
  const epMap = new Map(project.episodes.map((e) => [e.id, e]));
  const charMap = new Map(project.characters.map((c) => [c.id, c]));

  const imageCache = new Map<string, HTMLImageElement | null>();
  for (const sc of scenes) {
    const imgUrl = sc.locationImageOverride || (sc.locationId ? locMap.get(sc.locationId)?.mainImageUrl : '') || '';
    if (imgUrl && !imageCache.has(imgUrl)) {
      imageCache.set(imgUrl, await loadImageElement(imgUrl));
    }
  }

  // Draw Scene Cards
  for (const sc of scenes) {
    ctx.fillStyle = '#161a22';
    ctx.strokeStyle = sc.isKeyScene ? '#e5a93c' : sc.isEnding ? '#10b981' : '#2e3545';
    ctx.lineWidth = sc.isKeyScene || sc.isEnding ? 2 : 1;
    ctx.fillRect(sc.x, sc.y, sc.width, sc.height);
    ctx.strokeRect(sc.x, sc.y, sc.width, sc.height);

    const imgUrl = sc.locationImageOverride || (sc.locationId ? locMap.get(sc.locationId)?.mainImageUrl : '') || '';
    const imgEl = imgUrl ? imageCache.get(imgUrl) : null;
    let textTop = sc.y + 18;
    if (imgEl) {
      ctx.drawImage(imgEl, sc.x + 8, sc.y + 8, sc.width - 16, 76);
      textTop = sc.y + 102;
    }

    const epTitle = epMap.get(sc.episodeId)?.title || '';
    ctx.fillStyle = '#e5a93c';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(`${lang === 'uk' ? 'СЦЕНА' : 'SCENE'} ${sc.sceneNumber} · ${epTitle}`.slice(0, 38), sc.x + 12, textTop);

    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sc.title.slice(0, 32), sc.x + 12, textTop + 18);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '12px "DM Sans", sans-serif';
    const wrapped = wrapCanvasText(ctx, sc.summary || sc.bodyText || '', sc.width - 24).slice(0, 2);
    wrapped.forEach((line, idx) => {
      ctx.fillText(line, sc.x + 12, textTop + 36 + idx * 15);
    });

    const charNames = sc.characterIds
      .map((cid) => charMap.get(cid))
      .filter(Boolean)
      .map((c) => c!.firstName)
      .join(', ');
    if (charNames) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px "DM Sans", sans-serif';
      ctx.fillText(charNames.slice(0, 36), sc.x + 12, sc.y + sc.height - 14);
    }
  }

  ctx.restore();

  const imgData = canvas.toDataURL('image/jpeg', 0.92);
  const pdf = new jsPDF({
    orientation: worldW >= worldH ? 'landscape' : 'portrait',
    unit: 'px',
    format: [worldW, worldH],
  });
  pdf.addImage(imgData, 'JPEG', 0, 0, worldW, worldH);
  pdf.save(`${safeSlug(project.title)}_story_map.pdf`);
}

export async function exportScriptToPdf(project: NovelProject, lang: Language): Promise<void> {
  const fullText = buildScriptPlainText(project, lang);
  const pageWidth = 794;
  const pageHeight = 1123;
  const margin = 56;
  const lineHeight = 20;
  const maxTextWidth = pageWidth - margin * 2;

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = pageWidth * 2;
  measureCanvas.height = pageHeight * 2;
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return;
  mCtx.font = '14px "DM Sans", sans-serif';

  const wrappedLines: { text: string; bold: boolean }[] = [];
  for (const rawLine of fullText.split('\n')) {
    if (!rawLine.trim()) {
      wrappedLines.push({ text: '', bold: false });
      continue;
    }
    const isBold =
      rawLine.startsWith('### ') ||
      rawLine.startsWith('[СЦЕНА') ||
      rawLine.startsWith('[SCENE') ||
      rawLine === project.title.toUpperCase();
    mCtx.font = isBold ? 'bold 15px "Plus Jakarta Sans", sans-serif' : '14px "DM Sans", sans-serif';
    const chunks = wrapCanvasText(mCtx, rawLine, maxTextWidth);
    for (const c of chunks) {
      wrappedLines.push({ text: c, bold: isBold });
    }
  }

  const linesPerPage = Math.floor((pageHeight - margin * 2) / lineHeight);
  const totalPages = Math.max(1, Math.ceil(wrappedLines.length / linesPerPage));

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  for (let p = 0; p < totalPages; p++) {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidth * 2;
    canvas.height = pageHeight * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.scale(2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidth, pageHeight);

    const slice = wrappedLines.slice(p * linesPerPage, (p + 1) * linesPerPage);
    let y = margin + 12;
    for (const item of slice) {
      ctx.fillStyle = item.bold ? '#0f172a' : '#334155';
      ctx.font = item.bold
        ? 'bold 15px "Plus Jakarta Sans", sans-serif'
        : '14px "DM Sans", sans-serif';
      ctx.fillText(item.text, margin, y);
      y += lineHeight;
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "DM Sans", sans-serif';
    ctx.fillText(`${project.title} · ${p + 1} / ${totalPages}`, margin, pageHeight - 24);

    if (p > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
  }

  pdf.save(`${safeSlug(project.title)}_script.pdf`);
}
