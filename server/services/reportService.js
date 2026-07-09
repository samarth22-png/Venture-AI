const PDFDocument = require("pdfkit");

// Color Palette & Design Tokens
const colors = {
  primary: "#6366f1",       // Indigo Accent
  dark: "#0f172a",          // Dark Slate (Body Text)
  gray: "#475569",          // Slate gray
  lightGray: "#cbd5e1",     // Divider line color
  boxBackground: "#f8fafc",  // Light container fill
  strengths: "#10b981",     // Emerald
  weaknesses: "#ef4444",    // Rose
  opportunities: "#06b6d4", // Cyan
  threats: "#f59e0b",       // Amber
};

// Helper: Draw horizontal separator line
const drawLine = (doc, y) => {
  doc.moveTo(50, y).lineTo(562, y).strokeColor(colors.lightGray).lineWidth(1).stroke();
};

// Helper: Calculate remaining usable vertical space
const getRemainingHeight = (doc) => {
  const bottomMargin = (doc.page.margins && doc.page.margins.bottom) !== undefined ? doc.page.margins.bottom : 50;
  return doc.page.height - bottomMargin - doc.y;
};

// Helper: Ensure enough space on current page, otherwise add a new page
const ensureSpace = (doc, requiredHeight) => {
  const remaining = getRemainingHeight(doc);
  if (remaining < requiredHeight) {
    doc.addPage();
    return true;
  }
  return false;
};

// Helper: Render section headers consistently
const renderSectionHeader = (doc, title) => {
  ensureSpace(doc, 110);
  doc.font("Helvetica-Bold")
     .fontSize(18)
     .fillColor(colors.primary)
     .text(title, 50, doc.y);
  doc.moveDown(0.3);
  drawLine(doc, doc.y);
  doc.moveDown(0.8);
};

// Helper: Parse markdown text into blocks (paragraphs and lists)
const parseMarkdownBlocks = (text) => {
  if (!text) return [];
  // Replace literal '\n' sequences with real newlines
  const cleaned = text.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
  const rawBlocks = cleaned.split(/\n\n+/);
  const blocks = [];

  for (let block of rawBlocks) {
    block = block.trim();
    if (!block) continue;

    const lines = block.split("\n");
    let isList = false;
    let listItems = [];

    for (let line of lines) {
      const trimmedLine = line.trim();
      const bulletMatch = trimmedLine.match(/^[-*•+]\s+(.*)/);
      const numberMatch = trimmedLine.match(/^(\d+)\.\s+(.*)/);

      if (bulletMatch) {
        isList = true;
        listItems.push({ type: "bullet", text: bulletMatch[1] });
      } else if (numberMatch) {
        isList = true;
        listItems.push({ type: "number", number: numberMatch[1], text: numberMatch[2] });
      } else {
        if (isList && listItems.length > 0) {
          listItems[listItems.length - 1].text += " " + trimmedLine;
        } else {
          if (listItems.length > 0) {
            blocks.push({ type: "list", items: listItems });
            listItems = [];
            isList = false;
          }
          blocks.push({ type: "paragraph", text: trimmedLine });
        }
      }
    }

    if (listItems.length > 0) {
      blocks.push({ type: "list", items: listItems });
    }
  }

  return blocks;
};

// Helper: Render mixed plain/bold text inline
const renderMarkdownInlineAt = (doc, text, x, y, options = {}) => {
  const {
    baseFont = "Helvetica",
    boldFont = "Helvetica-Bold",
    fontSize = 10.5,
    color = colors.dark,
    align = "left",
    lineGap = 4,
    width = 512,
  } = options;

  doc.fontSize(fontSize).fillColor(color);

  if (y !== undefined) {
    doc.y = y;
  }

  const parts = text.split("**");

  // Preprocess parts to move leading spaces to trailing spaces of previous parts
  // to avoid PDFKit stripping leading spaces in continued text blocks.
  for (let i = 1; i < parts.length; i++) {
    if (parts[i].startsWith(" ")) {
      parts[i] = parts[i].substring(1);
      parts[i - 1] = parts[i - 1] + " ";
    }
  }

  for (let i = 0; i < parts.length; i++) {
    const isBold = i % 2 === 1;
    const partText = parts[i];

    if (partText === "" && parts.length > 1) {
      continue;
    }

    doc.font(isBold ? boldFont : baseFont);

    let isLast = true;
    for (let j = i + 1; j < parts.length; j++) {
      if (parts[j] !== "") {
        isLast = false;
        break;
      }
    }

    if (i === 0) {
      doc.text(partText, x, doc.y, {
        align,
        lineGap,
        width,
        continued: !isLast,
      });
    } else {
      doc.text(partText, {
        align,
        lineGap,
        width,
        continued: !isLast,
      });
    }
  }
};

// Helper: Render bullet list item
const renderBulletItem = (doc, text, y, options = {}) => {
  const fontSize = options.fontSize || 10;
  const color = options.color || colors.dark;
  doc.font("Helvetica-Bold").fontSize(fontSize).fillColor(colors.primary).text("•", 60, y, { lineGap: 3 });
  renderMarkdownInlineAt(doc, text, 72, y, {
    ...options,
    fontSize,
    color,
    align: "left",
    width: 490,
  });
};

// Helper: Render numbered list item
const renderNumberItem = (doc, number, text, y, options = {}) => {
  const fontSize = options.fontSize || 10;
  const color = options.color || colors.dark;
  doc.font("Helvetica-Bold").fontSize(fontSize).fillColor(colors.primary).text(`${number}.`, 55, y, { lineGap: 3 });
  renderMarkdownInlineAt(doc, text, 72, y, {
    ...options,
    fontSize,
    color,
    align: "left",
    width: 490,
  });
};

// Helper: Render markdown content block
const renderMarkdownContent = (doc, content, options = {}) => {
  if (!content) {
    doc.font("Helvetica")
       .fontSize(10.5)
       .fillColor(colors.dark)
       .text("Analysis segment not available.", 50, doc.y, { align: "left", lineGap: 4 });
    return;
  }

  const blocks = parseMarkdownBlocks(content);

  for (let block of blocks) {
    if (block.type === "paragraph") {
      ensureSpace(doc, 25);
      renderMarkdownInlineAt(doc, block.text, 50, doc.y, {
        baseFont: options.baseFont || "Helvetica",
        boldFont: options.boldFont || "Helvetica-Bold",
        fontSize: options.fontSize || 10.5,
        color: options.color || colors.dark,
        align: "left",
        lineGap: options.lineGap || 4,
        width: 512,
      });
      doc.moveDown(0.8);
    } else if (block.type === "list") {
      for (let item of block.items) {
        ensureSpace(doc, 20);

        if (item.type === "bullet") {
          renderBulletItem(doc, item.text, doc.y, {
            fontSize: options.fontSize || 10,
            color: options.color || colors.dark,
            lineGap: options.lineGap || 3,
          });
        } else if (item.type === "number") {
          renderNumberItem(doc, item.number, item.text, doc.y, {
            fontSize: options.fontSize || 10,
            color: options.color || colors.dark,
            lineGap: options.lineGap || 3,
          });
        }
        doc.moveDown(0.4);
      }
      doc.moveDown(0.4);
    }
  }
};

// Helper: Render Cover Page
const renderCoverPage = (doc, startup, colors) => {
  const oldMargins = doc.page.margins;
  doc.page.margins = { top: 0, bottom: 0, left: 0, right: 0 };

  doc.rect(0, 0, doc.page.width, doc.page.height).fillColor("#090d16").fill();
  doc.rect(0, 0, doc.page.width, 10).fillColor(colors.primary).fill();

  doc.fillColor("#ffffff")
     .font("Helvetica-Bold")
     .fontSize(34)
     .text("VentureAI", 50, 150);

  doc.fillColor(colors.lightGray)
     .font("Helvetica")
     .fontSize(12)
     .text("AI-Powered Business Intelligence Platform", 50, 195);

  doc.moveTo(50, 230).lineTo(562, 230).strokeColor(colors.gray).lineWidth(0.5).stroke();

  doc.fillColor(colors.primary)
     .font("Helvetica-Bold")
     .fontSize(11)
     .text("BUSINESS INTELLIGENCE REPORT", 50, 280);

  const normalizedName = startup.startupName ? startup.startupName.trim() : "Unnamed Startup";
  doc.fillColor("#ffffff")
     .font("Helvetica-Bold")
     .fontSize(32)
     .text(normalizedName, 50, 310, { width: 512 });

  const metaY = 460;
  const drawMetaRow = (label, value, y) => {
    doc.fillColor(colors.lightGray).font("Helvetica-Bold").fontSize(9.5).text(label.toUpperCase(), 50, y);
    doc.fillColor("#ffffff").font("Helvetica").fontSize(11).text(value, 200, y);
  };

  drawMetaRow("Industry Sector", startup.industry || "N/A", metaY);
  drawMetaRow("Target Region", startup.country || "N/A", metaY + 22);
  drawMetaRow("Business Stage", startup.businessStage || "N/A", metaY + 44);

  const budgetVal = startup.budget ? `$${Number(startup.budget).toLocaleString()}` : "N/A";
  drawMetaRow("Initial Runway Budget", budgetVal, metaY + 66);

  const exportDate = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  drawMetaRow("Report Export Date", exportDate, metaY + 88);

  doc.moveTo(50, doc.page.height - 70).lineTo(562, doc.page.height - 70).strokeColor(colors.gray).lineWidth(0.5).stroke();

  doc.fillColor(colors.gray)
     .font("Helvetica")
     .fontSize(9)
     .text("Confidential Business Planning & Strategy Report", 50, doc.page.height - 58);

  doc.page.margins = oldMargins;
};

// Helper: Render Startup Snapshot (Page 2)
const renderStartupSnapshot = (doc, startup, colors) => {
  ensureSpace(doc, 150);

  renderSectionHeader(doc, "1. Startup Overview", colors);

  renderMarkdownContent(doc, startup.description, colors);
  doc.moveDown(1);

  const targetAudStr = startup.targetAudience || "N/A";
  const targetAudH = doc.font("Helvetica").fontSize(9.5).heightOfString(targetAudStr, { width: 230, lineGap: 2 });
  const boxHeight = Math.max(80, 55 + targetAudH + 15);

  ensureSpace(doc, boxHeight + 20);

  const currentY = doc.y;
  doc.rect(50, currentY, 512, boxHeight).fillColor(colors.boxBackground).fill();
  doc.rect(50, currentY, 4, boxHeight).fillColor(colors.primary).fill();
  doc.strokeColor(colors.lightGray).lineWidth(0.5).rect(50, currentY, 512, boxHeight).stroke();

  const leftX = 70;
  doc.font("Helvetica-Bold").fontSize(9).fillColor(colors.gray).text("INDUSTRY", leftX, currentY + 15);
  doc.font("Helvetica").fontSize(10).fillColor(colors.dark).text(startup.industry || "N/A", leftX, currentY + 28);

  doc.font("Helvetica-Bold").fontSize(9).fillColor(colors.gray).text("COUNTRY / LOCATION", leftX, currentY + 50);
  doc.font("Helvetica").fontSize(10).fillColor(colors.dark).text(startup.country || "N/A", leftX, currentY + 63);

  doc.font("Helvetica-Bold").fontSize(9).fillColor(colors.gray).text("BUSINESS STAGE", leftX, currentY + 85);
  doc.font("Helvetica").fontSize(10).fillColor(colors.dark).text(startup.businessStage || "N/A", leftX, currentY + 98);

  const rightX = 310;
  doc.font("Helvetica-Bold").fontSize(9).fillColor(colors.gray).text("ESTIMATED BUDGET RUNWAY", rightX, currentY + 15);
  const budgetStr = startup.budget ? `$${Number(startup.budget).toLocaleString()}` : "N/A";
  doc.font("Helvetica").fontSize(10).fillColor(colors.dark).text(budgetStr, rightX, currentY + 28);

  doc.font("Helvetica-Bold").fontSize(9).fillColor(colors.gray).text("TARGET AUDIENCE SEGMENT", rightX, currentY + 50);
  doc.font("Helvetica").fontSize(9.5).fillColor(colors.dark).text(targetAudStr, rightX, currentY + 63, { width: 230, lineGap: 2 });

  doc.x = 50;
  doc.y = currentY + boxHeight + 20;
};

// Helper: Render Business and Revenue Models
const renderBusinessAndRevenueModel = (doc, analysis, colors) => {
  renderSectionHeader(doc, "5. Business & Revenue Model", colors);

  doc.font("Helvetica-Bold").fontSize(12).fillColor(colors.dark).text("Business Operations Model", 50, doc.y);
  doc.moveDown(0.4);
  renderMarkdownContent(doc, analysis.businessModel, colors);
  doc.moveDown(1);

  ensureSpace(doc, 60);
  doc.font("Helvetica-Bold").fontSize(12).fillColor(colors.dark).text("Revenue Generation & Pricing Strategy", 50, doc.y);
  doc.moveDown(0.4);
  renderMarkdownContent(doc, analysis.revenueModel, colors);
  doc.moveDown(1.5);
};

// Helper: Render SWOT Quadrant Card
const getSWOTCardHeight = (doc, items, width) => {
  let height = 35;
  doc.font("Helvetica").fontSize(9.5);
  if (Array.isArray(items) && items.length > 0) {
    items.forEach(item => {
      height += doc.heightOfString(item, { width: width - 35, lineGap: 2 }) + 6;
    });
  } else {
    height += 20;
  }
  return height + 10;
};

const drawSWOTCard = (doc, title, items, x, y, width, height, headerColor) => {
  doc.rect(x, y, width, height).fillColor(colors.boxBackground).fill();
  doc.rect(x, y, 4, height).fillColor(headerColor).fill();
  doc.strokeColor(colors.lightGray).lineWidth(0.5).rect(x, y, width, height).stroke();

  doc.font("Helvetica-Bold").fontSize(12).fillColor(headerColor).text(title, x + 15, y + 12);

  let currentY = y + 32;
  doc.font("Helvetica").fontSize(9.5).fillColor(colors.dark);
  if (Array.isArray(items) && items.length > 0) {
    items.forEach(item => {
      doc.font("Helvetica-Bold").fillColor(headerColor).text("•", x + 15, currentY);

      const itemHeight = doc.font("Helvetica").fontSize(9.5).heightOfString(item, { width: width - 35, lineGap: 2 });

      renderMarkdownInlineAt(doc, item, x + 25, currentY, {
        baseFont: "Helvetica",
        boldFont: "Helvetica-Bold",
        fontSize: 9.5,
        color: colors.dark,
        align: "left",
        width: width - 35,
        lineGap: 2,
      });
      currentY += itemHeight + 6;
    });
  } else {
    doc.text("No details available.", x + 15, currentY);
  }
};

// Helper: Render Financial Projections (Timeline Cards)
const renderFinancialProjections = (doc, content, colors) => {
  renderSectionHeader(doc, "7. Financial Projections", colors);

  if (!content) {
    doc.font("Helvetica").fontSize(11).fillColor(colors.dark).text("Financial projections not available.", 50, doc.y);
    doc.moveDown(1);
    return;
  }

  const normalized = content.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
  const paragraphs = normalized.split(/\n\n+/);
  let renderedTimeline = false;

  const hasYears = paragraphs.some(p => p.trim().startsWith("**Year"));

  if (hasYears) {
    for (let p of paragraphs) {
      p = p.trim();
      if (!p) continue;

      if (p.startsWith("**Year")) {
        const inlineMatch = p.match(/^\*\*(Year\s+\d+[:\-]?.*?)\*\*\s*[:\-]?\s*([\s\S]+)$/i);

        if (inlineMatch) {
          const yearTitle = inlineMatch[1].trim();
          const yearDesc = inlineMatch[2].trim();

          const cardHeight = doc.font("Helvetica").fontSize(10).heightOfString(yearDesc, { width: 480, lineGap: 3 }) + 40;
          ensureSpace(doc, cardHeight + 15);

          const startY = doc.y;
          doc.rect(50, startY, 512, cardHeight).fillColor(colors.boxBackground).fill();
          doc.rect(50, startY, 4, cardHeight).fillColor(colors.primary).fill();
          doc.strokeColor(colors.lightGray).lineWidth(0.5).rect(50, startY, 512, cardHeight).stroke();

          doc.font("Helvetica-Bold").fontSize(11).fillColor(colors.primary).text(yearTitle.toUpperCase(), 70, startY + 12);

          renderMarkdownInlineAt(doc, yearDesc, 70, startY + 28, {
            baseFont: "Helvetica",
            boldFont: "Helvetica-Bold",
            fontSize: 10,
            color: colors.dark,
            align: "left",
            width: 480,
            lineGap: 3,
          });

          doc.x = 50;
          doc.y = startY + cardHeight + 12;
          renderedTimeline = true;
        } else {
          ensureSpace(doc, 30);
          renderMarkdownContent(doc, p, colors);
        }
      } else {
        ensureSpace(doc, 30);
        renderMarkdownContent(doc, p, colors);
      }
    }
  }

  if (!renderedTimeline) {
    renderMarkdownContent(doc, content, colors);
  }

  doc.moveDown(0.5);
  const noteText = "Advisory Note: These projections are AI-generated models for early stage exploration and planning guidance. They are not audited financial advice or certified forecasts.";
  const noteHeight = doc.font("Helvetica-Oblique").fontSize(8.5).heightOfString(noteText, { width: 512, lineGap: 3 }) + 10;
  ensureSpace(doc, noteHeight + 15);

  doc.font("Helvetica-Oblique").fontSize(8.5).fillColor(colors.gray).text(noteText, 50, doc.y, { align: "left", lineGap: 3, width: 512 });
  doc.moveDown(1.5);
};

// Helper: Render Competitor Matrix Cards
const renderCompetitors = (doc, analysis, colors) => {
  renderSectionHeader(doc, "8. Competitor Landscape", colors);

  renderMarkdownContent(doc, analysis.competitorAnalysis, colors);
  doc.moveDown(1);

  if (Array.isArray(analysis.competitors) && analysis.competitors.length > 0) {
    ensureSpace(doc, 40);
    doc.font("Helvetica-Bold").fontSize(13).fillColor(colors.dark).text("Key Competitor Matrix", 50, doc.y);
    doc.moveDown(0.6);

    analysis.competitors.forEach((comp) => {
      doc.font("Helvetica-Bold").fontSize(11);
      const nameH = doc.heightOfString(comp.name || "Unnamed Competitor", { width: 480 });

      doc.font("Helvetica").fontSize(9.5);
      const descText = comp.description ? `Market Position: ${comp.description}` : "";
      const descH = descText ? doc.heightOfString(descText, { width: 480, lineGap: 2 }) : 0;

      const diffText = comp.differentiator ? `VentureAI Differentiator: ${comp.differentiator}` : "";
      const diffH = diffText ? doc.heightOfString(diffText, { width: 480, lineGap: 2 }) : 0;

      const totalH = nameH + descH + diffH + 25;

      ensureSpace(doc, totalH + 15);

      const startY = doc.y;

      doc.rect(50, startY, 512, totalH).fillColor(colors.boxBackground).fill();
      doc.rect(50, startY, 4, totalH).fillColor(colors.gray).fill();
      doc.strokeColor(colors.lightGray).lineWidth(0.5).rect(50, startY, 512, totalH).stroke();

      doc.font("Helvetica-Bold").fontSize(11).fillColor(colors.primary).text(comp.name || "Unnamed Competitor", 70, startY + 10, { width: 480 });

      let nextY = startY + 10 + nameH + 5;

      if (comp.description) {
        doc.font("Helvetica-Bold").fontSize(9.5).fillColor(colors.dark).text("Market Position: ", 70, nextY, { continued: true });
        doc.font("Helvetica").text(comp.description);
        nextY = doc.y + 4;
      }

      if (comp.differentiator) {
        doc.font("Helvetica-Bold").fontSize(9.5).fillColor(colors.primary).text("VentureAI Differentiator: ", 70, nextY, { continued: true });
        doc.font("Helvetica").fillColor(colors.dark).text(comp.differentiator);
      }

      doc.x = 50;
      doc.y = startY + totalH + 10;
    });
  }
};

// Helper: Render Risks & Opportunities Lists
const renderRisksAndOpportunities = (doc, risks, opportunities, colors) => {
  renderSectionHeader(doc, "9. Risks & Growth Opportunities", colors);

  doc.font("Helvetica-Bold").fontSize(13).fillColor(colors.dark).text("Strategic Business Risks", 50, doc.y);
  doc.moveDown(0.5);

  if (Array.isArray(risks) && risks.length > 0) {
    risks.forEach((risk) => {
      const match = risk.match(/^\*\*(.*?)\*\*[:\-]?\s*([\s\S]+)$/);

      ensureSpace(doc, 45);
      if (match) {
        const title = match[1].trim();
        const desc = match[2].trim();

        doc.font("Helvetica-Bold").fontSize(10.5).fillColor(colors.weaknesses).text(`•  ${title}`, 60, doc.y);
        renderMarkdownInlineAt(doc, desc, 72, doc.y, {
          baseFont: "Helvetica",
          boldFont: "Helvetica-Bold",
          fontSize: 10,
          color: colors.dark,
          align: "left",
          width: 490,
          lineGap: 3,
        });
      } else {
        renderBulletItem(doc, risk, doc.y, {
          fontSize: 10,
          color: colors.dark,
          lineGap: 3,
        });
      }
      doc.moveDown(0.6);
    });
  } else {
    doc.font("Helvetica").fontSize(10).fillColor(colors.dark).text("No structural risks generated.", 60, doc.y);
    doc.moveDown(0.5);
  }

  doc.moveDown(1);

  ensureSpace(doc, 60);
  doc.font("Helvetica-Bold").fontSize(13).fillColor(colors.dark).text("Growth & Expansion Opportunities", 50, doc.y);
  doc.moveDown(0.5);

  if (Array.isArray(opportunities) && opportunities.length > 0) {
    opportunities.forEach((opp) => {
      const match = opp.match(/^\*\*(.*?)\*\*[:\-]?\s*([\s\S]+)$/);

      ensureSpace(doc, 45);
      if (match) {
        const title = match[1].trim();
        const desc = match[2].trim();

        doc.font("Helvetica-Bold").fontSize(10.5).fillColor(colors.opportunities).text(`•  ${title}`, 60, doc.y);
        renderMarkdownInlineAt(doc, desc, 72, doc.y, {
          baseFont: "Helvetica",
          boldFont: "Helvetica-Bold",
          fontSize: 10,
          color: colors.dark,
          align: "left",
          width: 490,
          lineGap: 3,
        });
      } else {
        renderBulletItem(doc, opp, doc.y, {
          fontSize: 10,
          color: colors.dark,
          lineGap: 3,
        });
      }
      doc.moveDown(0.6);
    });
  } else {
    doc.font("Helvetica").fontSize(10).fillColor(colors.dark).text("No strategic growth paths generated.", 60, doc.y);
    doc.moveDown(0.5);
  }

  doc.x = 50;
  doc.moveDown(1.5);
};

// Helper: Render Disclaimer
const renderDisclaimer = (doc, colors) => {
  ensureSpace(doc, 130);

  doc.font("Helvetica-Bold").fontSize(14).fillColor(colors.primary).text("VentureAI Disclaimer", 50, doc.y);
  doc.moveDown(0.5);
  drawLine(doc, doc.y);
  doc.moveDown(0.8);

  const disclaimerText = "VentureAI is an automated business intelligence planning tool. The summaries, analyses, SWOT vectors, projections, and reports are AI-generated based on user input parameters. They are designed for conceptual exploration, brainstorming, and educational pitch guidance only. These models do not guarantee business success, market demand, or regulatory approval. All financial calculations, regulatory restrictions, legal agreements, tax liabilities, and competitor strategies must be verified independently with qualified audits and professional advisors before executing business setups or investments.";

  doc.font("Helvetica").fontSize(8.5).fillColor(colors.gray).text(disclaimerText, 50, doc.y, {
    align: "left",
    lineGap: 3,
    width: 512,
  });
};

/**
 * Generates a professional PDF business report for a startup's AI analysis.
 *
 * @param {Object} startup - The Startup document (with nested analysis)
 * @returns {Promise<Buffer>} Resolves to a binary PDF Buffer
 */
const generateStartupPDF = (startup) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        margin: 50,
        bufferPages: true,
      });

      const chunks = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => {
        const result = Buffer.concat(chunks);
        resolve(result);
      });
      doc.on("error", (err) => reject(err));

      // 1. COVER PAGE
      renderCoverPage(doc, startup, colors);

      // 2. REPORT BODY: Startup Overview
      doc.addPage();
      doc.fillColor(colors.dark);
      renderStartupSnapshot(doc, startup, colors);

      // 3. Executive Summary
      renderSectionHeader(doc, "2. Executive Summary", colors);
      renderMarkdownContent(doc, startup.analysis.executiveSummary, colors);
      doc.moveDown(1.5);

      // 4. Market Analysis
      renderSectionHeader(doc, "3. Market Analysis", colors);
      renderMarkdownContent(doc, startup.analysis.marketAnalysis, colors);
      doc.moveDown(1.5);

      // 5. Target Audience Analysis
      renderSectionHeader(doc, "4. Target Audience Analysis", colors);
      renderMarkdownContent(doc, startup.analysis.targetAudienceAnalysis, colors);
      doc.moveDown(1.5);

      // 6. Business & Revenue Model
      renderBusinessAndRevenueModel(doc, startup.analysis, colors);

      // 7. SWOT Analysis
      renderSectionHeader(doc, "6. SWOT Analysis", colors);

      const swot = startup.analysis.swot || {};
      const colWidth = 246;
      const gap = 20;

      const strengths = swot.strengths || [];
      const weaknesses = swot.weaknesses || [];
      const opportunities = swot.opportunities || [];
      const threats = swot.threats || [];

      const sHeight = getSWOTCardHeight(doc, strengths, colWidth);
      const wHeight = getSWOTCardHeight(doc, weaknesses, colWidth);
      const oHeight = getSWOTCardHeight(doc, opportunities, colWidth);
      const tHeight = getSWOTCardHeight(doc, threats, colWidth);

      const row1Height = Math.max(sHeight, wHeight);
      const row2Height = Math.max(oHeight, tHeight);

      const totalSWOTLength = [
        ...strengths,
        ...weaknesses,
        ...opportunities,
        ...threats
      ].reduce((sum, item) => sum + item.length, 0);

      const useGrid = totalSWOTLength < 800 && (row1Height + row2Height + 40) < getRemainingHeight(doc);

      if (useGrid) {
        const startY = doc.y;

        // Row 1
        drawSWOTCard(doc, "Strengths", strengths, 50, startY, colWidth, row1Height, colors.strengths);
        drawSWOTCard(doc, "Weaknesses", weaknesses, 50 + colWidth + gap, startY, colWidth, row1Height, colors.weaknesses);

        // Row 2
        const row2Y = startY + row1Height + 15;
        drawSWOTCard(doc, "Opportunities", opportunities, 50, row2Y, colWidth, row2Height, colors.opportunities);
        drawSWOTCard(doc, "Threats", threats, 50 + colWidth + gap, row2Y, colWidth, row2Height, colors.threats);

        doc.x = 50;
        doc.y = row2Y + row2Height + 15;
      } else {
        const renderVerticalSWOT = (title, items, headerColor) => {
          const cardHeight = getSWOTCardHeight(doc, items, 512);
          ensureSpace(doc, cardHeight + 15);
          drawSWOTCard(doc, title, items, 50, doc.y, 512, cardHeight, headerColor);
          doc.x = 50;
          doc.y += cardHeight + 15;
        };

        renderVerticalSWOT("Strengths", strengths, colors.strengths);
        renderVerticalSWOT("Weaknesses", weaknesses, colors.weaknesses);
        renderVerticalSWOT("Opportunities", opportunities, colors.opportunities);
        renderVerticalSWOT("Threats", threats, colors.threats);
      }
      doc.moveDown(1);

      // 8. Financial Projections
      renderFinancialProjections(doc, startup.analysis.financialProjection, colors);

      // 9. Competitor Landscape
      renderCompetitors(doc, startup.analysis, colors);

      // 10. Risks & Growth Opportunities
      renderRisksAndOpportunities(doc, startup.analysis.risks, startup.analysis.growthOpportunities, colors);

      // 11. Disclaimer
      renderDisclaimer(doc, colors);

      // ==========================================
      // PAGE NUMBERS & HEADER/FOOTER FORMATTING
      // ==========================================
      const range = doc.bufferedPageRange();
      const pageCountBeforeFooters = range.count;

      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);

        if (i > range.start) {
          const oldMargins = doc.page.margins;
          doc.page.margins = { top: 0, bottom: 0, left: 0, right: 0 };

          // Running Header
          doc.fontSize(8)
             .fillColor(colors.gray)
             .font("Helvetica")
             .text("VentureAI Business Intelligence Analysis", 50, 20, { align: "left" });
          doc.moveTo(50, 32).lineTo(562, 32).strokeColor(colors.lightGray).lineWidth(0.5).stroke();

          // Running Footer
          doc.moveTo(50, doc.page.height - 45).lineTo(562, doc.page.height - 45).strokeColor(colors.lightGray).lineWidth(0.5).stroke();
          doc.fontSize(8)
             .fillColor(colors.gray)
             .font("Helvetica")
             .text(`Page ${i - range.start} of ${range.count - 1}`, 50, doc.page.height - 35, { align: "right" });

          doc.page.margins = oldMargins;
        }
      }

      const finalRange = doc.bufferedPageRange();
      if (finalRange.count !== pageCountBeforeFooters) {
        reject(new Error(`Pagination integrity violation: Page count changed from ${pageCountBeforeFooters} to ${finalRange.count} during footer rendering.`));
        return;
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = { generateStartupPDF };
