const PDFDocument = require("pdfkit");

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
        bufferPages: true, // Enables secondary pass for accurate total page counts
      });

      const chunks = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => {
        const result = Buffer.concat(chunks);
        resolve(result);
      });
      doc.on("error", (err) => reject(err));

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
      const drawLine = (y) => {
        doc.moveTo(50, y).lineTo(562, y).strokeColor(colors.lightGray).lineWidth(1).stroke();
      };

      // ==========================================
      // PAGE 1: COVER PAGE
      // ==========================================
      // Background Accent Fill
      doc.rect(0, 0, doc.page.width, doc.page.height).fillColor("#090d16").fill(); // Deep space theme
      
      // Top accent band
      doc.rect(0, 0, doc.page.width, 15).fillColor(colors.primary).fill();

      // VentureAI Title
      doc.fillColor("#ffffff")
         .font("Helvetica-Bold")
         .fontSize(38)
         .text("VentureAI", 50, 200);

      // Subtitle
      doc.fillColor(colors.lightGray)
         .font("Helvetica")
         .fontSize(16)
         .text("AI-Powered Business Intelligence Platform", 50, 245);

      // Startup Name
      doc.fillColor("#ffffff")
         .font("Helvetica-Bold")
         .fontSize(28)
         .text(startup.startupName, 50, 360, { width: 500 });

      // Core profile metadata listing
      doc.fillColor(colors.lightGray)
         .font("Helvetica")
         .fontSize(12)
         .text(`Industry Sector: ${startup.industry}`, 50, 480)
         .text(`Target Region: ${startup.country}`, 50, 500)
         .text(`Business Stage: ${startup.businessStage}`, 50, 520)
         .text(`Initial Runway Budget: $${Number(startup.budget).toLocaleString()}`, 50, 540)
         .text(`Report Export Date: ${new Date().toLocaleDateString()}`, 50, 560);

      // Bottom disclaimer note
      doc.fillColor(colors.gray)
         .fontSize(10)
         .text("Confidential Business Planning & Strategy Report", 50, doc.page.height - 80);

      // ==========================================
      // SECOND PAGE: REPORT BODY
      // ==========================================
      doc.addPage();
      
      // Reset color for body content
      doc.fillColor(colors.dark);

      // 1. Startup Overview
      doc.font("Helvetica-Bold").fontSize(18).fillColor(colors.primary).text("1. Startup Overview", 50, 50);
      doc.moveDown(0.5);
      drawLine(doc.y);
      doc.moveDown(1);

      // Description
      doc.font("Helvetica").fontSize(11).fillColor(colors.dark).text(startup.description, {
        align: "justify",
        lineGap: 4,
      });
      doc.moveDown(1.5);

      // Details Summary Matrix Box
      const detailsY = doc.y;
      doc.rect(50, detailsY, 512, 90).fillColor(colors.boxBackground).fill();
      doc.strokeColor(colors.lightGray).lineWidth(1).rect(50, detailsY, 512, 90).stroke();

      doc.fillColor(colors.dark)
         .font("Helvetica-Bold").fontSize(10).text("Industry", 70, detailsY + 15)
         .font("Helvetica").fontSize(10).text(startup.industry, 70, detailsY + 30)

         .font("Helvetica-Bold").fontSize(10).text("Country/Location", 220, detailsY + 15)
         .font("Helvetica").fontSize(10).text(startup.country, 220, detailsY + 30)

         .font("Helvetica-Bold").fontSize(10).text("Business Stage", 390, detailsY + 15)
         .font("Helvetica").fontSize(10).text(startup.businessStage, 390, detailsY + 30)

         .font("Helvetica-Bold").fontSize(10).text("Target Audience Segment", 70, detailsY + 55)
         .font("Helvetica").fontSize(10).text(startup.targetAudience, 70, detailsY + 70, { width: 300 })

         .font("Helvetica-Bold").fontSize(10).text("Estimated Budget Runway", 390, detailsY + 55)
         .font("Helvetica").fontSize(10).text(`$${Number(startup.budget).toLocaleString()}`, 390, detailsY + 70);

      // Advance layout marker past the box
      doc.y = detailsY + 120;

      // Helper function to render sections with auto-formatting
      const renderSection = (title, content) => {
        doc.font("Helvetica-Bold").fontSize(18).fillColor(colors.primary).text(title);
        doc.moveDown(0.5);
        drawLine(doc.y);
        doc.moveDown(1);
        doc.font("Helvetica").fontSize(11).fillColor(colors.dark).text(content || "Analysis segment not available.", {
          align: "justify",
          lineGap: 4,
        });
        doc.moveDown(2);
      };

      // 2. Executive Summary
      renderSection("2. Executive Summary", startup.analysis.executiveSummary);

      // 3. Market Analysis
      renderSection("3. Market Analysis", startup.analysis.marketAnalysis);

      // 4. Target Audience Analysis
      renderSection("4. Target Audience Analysis", startup.analysis.targetAudienceAnalysis);

      // 5. Business & Revenue Model
      doc.font("Helvetica-Bold").fontSize(18).fillColor(colors.primary).text("5. Business & Revenue Model");
      doc.moveDown(0.5);
      drawLine(doc.y);
      doc.moveDown(1);
      
      doc.font("Helvetica-Bold").fontSize(12).fillColor(colors.dark).text("Business Operations Model");
      doc.moveDown(0.3);
      doc.font("Helvetica").fontSize(11).text(startup.analysis.businessModel, { align: "justify", lineGap: 4 });
      doc.moveDown(1.5);

      doc.font("Helvetica-Bold").fontSize(12).text("Revenue Generation & Pricing Strategy");
      doc.moveDown(0.3);
      doc.font("Helvetica").fontSize(11).text(startup.analysis.revenueModel, { align: "justify", lineGap: 4 });
      doc.moveDown(2);

      // 6. SWOT Analysis
      doc.font("Helvetica-Bold").fontSize(18).fillColor(colors.primary).text("6. SWOT Analysis");
      doc.moveDown(0.5);
      drawLine(doc.y);
      doc.moveDown(1);

      const renderBulletList = (listTitle, items, headerColor) => {
        doc.font("Helvetica-Bold").fontSize(12).fillColor(headerColor).text(listTitle);
        doc.moveDown(0.4);
        doc.font("Helvetica").fontSize(10).fillColor(colors.dark);
        if (Array.isArray(items) && items.length > 0) {
          items.forEach((item) => {
            doc.text(`• ${item}`, { indent: 15, lineGap: 3 });
          });
        } else {
          doc.text("No details available for this sector.", { indent: 15 });
        }
        doc.moveDown(1.2);
      };

      renderBulletList("Strengths", startup.analysis.swot.strengths, colors.strengths);
      renderBulletList("Weaknesses", startup.analysis.swot.weaknesses, colors.weaknesses);
      renderBulletList("Opportunities", startup.analysis.swot.opportunities, colors.opportunities);
      renderBulletList("Threats", startup.analysis.swot.threats, colors.threats);
      
      doc.moveDown(0.8);

      // 7. Financial Projections
      doc.font("Helvetica-Bold").fontSize(18).fillColor(colors.primary).text("7. Financial Projections");
      doc.moveDown(0.5);
      drawLine(doc.y);
      doc.moveDown(1);
      doc.font("Helvetica").fontSize(11).fillColor(colors.dark).text(startup.analysis.financialProjection, {
        align: "justify",
        lineGap: 4,
      });
      doc.moveDown(0.6);
      doc.font("Helvetica-Oblique").fontSize(8.5).fillColor(colors.gray).text(
        "Advisory Note: These projections are AI-generated models for early stage exploration and planning guidance. They are not audited financial advice or certified forecasts.",
        { lineGap: 3 }
      );
      doc.moveDown(2);

      // 8. Competitor Analysis
      renderSection("8. Competitor Landscape", startup.analysis.competitorAnalysis);

      // 9. Key Risks & Growth Opportunities
      doc.font("Helvetica-Bold").fontSize(18).fillColor(colors.primary).text("9. Risks & Growth Opportunities");
      doc.moveDown(0.5);
      drawLine(doc.y);
      doc.moveDown(1);

      doc.font("Helvetica-Bold").fontSize(12).fillColor(colors.dark).text("Strategic Business Risks");
      doc.moveDown(0.4);
      if (Array.isArray(startup.analysis.risks) && startup.analysis.risks.length > 0) {
        startup.analysis.risks.forEach((risk) => {
          doc.font("Helvetica").fontSize(10).text(`• ${risk}`, { indent: 15, lineGap: 3 });
        });
      } else {
        doc.font("Helvetica").fontSize(10).text("No structural risks generated.", { indent: 15 });
      }
      doc.moveDown(1.5);

      doc.font("Helvetica-Bold").fontSize(12).text("Growth & Expansion Opportunities");
      doc.moveDown(0.4);
      if (Array.isArray(startup.analysis.growthOpportunities) && startup.analysis.growthOpportunities.length > 0) {
        startup.analysis.growthOpportunities.forEach((opportunity) => {
          doc.font("Helvetica").fontSize(10).text(`• ${opportunity}`, { indent: 15, lineGap: 3 });
        });
      } else {
        doc.font("Helvetica").fontSize(10).text("No strategic growth paths generated.", { indent: 15 });
      }
      doc.moveDown(2);

      // 10. General Disclaimer
      doc.font("Helvetica-Bold").fontSize(14).fillColor(colors.primary).text("VentureAI Disclaimer");
      doc.moveDown(0.5);
      drawLine(doc.y);
      doc.moveDown(1);
      doc.font("Helvetica").fontSize(8.5).fillColor(colors.gray).text(
        "VentureAI is an automated business intelligence planning tool. The summaries, analyses, SWOT vectors, projections, and reports are AI-generated based on user input parameters. They are designed for conceptual exploration, brainstorming, and educational pitch guidance only. These models do not guarantee business success, market demand, or regulatory approval. All financial calculations, regulatory restrictions, legal agreements, tax liabilities, and competitor strategies must be verified independently with qualified audits and professional advisors before executing business setups or investments.",
        { align: "justify", lineGap: 3 }
      );

      // ==========================================
      // PAGE NUMBERS & HEADER/FOOTER FORMATTING
      // ==========================================
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);

        // Skip cover page (first page)
        if (i > range.start) {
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
        }
      }

      // Finalize the PDF compilation
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = { generateStartupPDF };
