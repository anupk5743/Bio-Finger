import { jsPDF } from 'jspdf';
import { Student } from '../types';
import { getDistinctStudentFingerprint } from '../assets/fingerprints';

export const pdfExportService = {
  /**
   * Generates and downloads an authentic A4 PDF matching the reference format:
   * - 6 students per page
   * - Dashed black borders
   * - Columns: S.No., Name, Mobile No, Fingerprint 1, Fingerprint 2, Fingerprint 3
   * - Black background with centered white fingerprint ridges
   */
  async generateStudentListPDF(students: Student[], batchName: string = 'All Batches'): Promise<void> {
    if (!students || students.length === 0) {
      throw new Error('No student records found to generate PDF.');
    }

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    // Page dimensions: 210 x 297 mm
    const marginX = 10;
    const startY = 16;
    const colWidths = [15, 38, 27, 36, 37, 37]; // Total width = 190 mm
    const colTitles = ['S.No.', 'Name', 'Mobile\nNo', 'Fingerprint 1', 'Fingerprint 2', 'Fingerprint 3'];
    const headerHeight = 13;
    const rowHeight = 42;
    const studentsPerPage = 6;

    const totalPages = Math.ceil(students.length / studentsPerPage);

    const drawHeader = () => {
      let curX = marginX;
      doc.setLineDashPattern([1, 1], 0);
      doc.setLineWidth(0.25);
      doc.setDrawColor(0, 0, 0);

      for (let i = 0; i < colWidths.length; i++) {
        const w = colWidths[i];
        doc.rect(curX, startY, w, headerHeight, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);

        const title = colTitles[i];
        if (title.includes('\n')) {
          const parts = title.split('\n');
          doc.text(parts[0], curX + w / 2, startY + 5, { align: 'center' });
          doc.text(parts[1], curX + w / 2, startY + 10, { align: 'center' });
        } else {
          doc.text(title, curX + w / 2, startY + 8, { align: 'center' });
        }
        curX += w;
      }
    };

    for (let page = 0; page < totalPages; page++) {
      if (page > 0) {
        doc.addPage();
      }

      drawHeader();

      const pageStudents = students.slice(page * studentsPerPage, (page + 1) * studentsPerPage);

      for (let r = 0; r < pageStudents.length; r++) {
        const student = pageStudents[r];
        const studentIndex = page * studentsPerPage + r + 1;
        const rowY = startY + headerHeight + r * rowHeight;

        let cx = marginX;

        // 1. S.No.
        doc.setLineDashPattern([1, 1], 0);
        doc.setLineWidth(0.25);
        doc.setDrawColor(0, 0, 0);
        doc.rect(cx, rowY, colWidths[0], rowHeight, 'S');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(0, 0, 0);
        doc.text(String(studentIndex), cx + colWidths[0] / 2, rowY + rowHeight / 2 + 1, { align: 'center' });
        cx += colWidths[0];

        // 2. Name
        doc.rect(cx, rowY, colWidths[1], rowHeight, 'S');
        const fullName = `${student.firstName} ${student.lastName}`.trim();
        // Split long name onto 2 lines if needed
        const splitName = doc.splitTextToSize(fullName, colWidths[1] - 4);
        if (splitName.length > 1) {
          doc.text(splitName[0], cx + colWidths[1] / 2, rowY + rowHeight / 2 - 2, { align: 'center' });
          doc.text(splitName[1], cx + colWidths[1] / 2, rowY + rowHeight / 2 + 4, { align: 'center' });
        } else {
          doc.text(fullName, cx + colWidths[1] / 2, rowY + rowHeight / 2 + 1, { align: 'center' });
        }
        cx += colWidths[1];

        // 3. Mobile No
        doc.rect(cx, rowY, colWidths[2], rowHeight, 'S');
        doc.text(student.mobileNumber || 'N/A', cx + colWidths[2] / 2, rowY + rowHeight / 2 + 1, { align: 'center' });
        cx += colWidths[2];

        // 4, 5, 6: Fingerprints 1, 2, 3
        const fingerSlots = [
          {
            slot: student.finger1,
            seed: `${student.id || student.mobileNumber}_FINGER_1`,
            index: 'FINGER_1' as const,
          },
          {
            slot: student.finger2,
            seed: `${student.id || student.mobileNumber}_FINGER_2`,
            index: 'FINGER_2' as const,
          },
          {
            slot: student.finger3,
            seed: `${student.id || student.mobileNumber}_FINGER_3`,
            index: 'FINGER_3' as const,
          },
        ];

        for (let f = 0; f < 3; f++) {
          const cw = colWidths[3 + f];
          const fingerInfo = fingerSlots[f];

          // Solid black cell background
          doc.setFillColor(0, 0, 0);
          doc.rect(cx, rowY, cw, rowHeight, 'F');

          // Dashed border around cell
          doc.setLineDashPattern([1, 1], 0);
          doc.setLineWidth(0.25);
          doc.setDrawColor(0, 0, 0);
          doc.rect(cx, rowY, cw, rowHeight, 'S');

          // Internal vertical divider between finger columns
          if (f > 0) {
            doc.setDrawColor(255, 255, 255);
            doc.setLineDashPattern([1, 1], 0);
            doc.line(cx, rowY, cx, rowY + rowHeight);
            doc.setDrawColor(0, 0, 0);
          }

          // Fingerprint image (white ridges on black)
          const imgData =
            fingerInfo.slot?.previewImage ||
            getDistinctStudentFingerprint(fingerInfo.seed, fingerInfo.index);

          if (imgData) {
            try {
              const imgW = 28;
              const imgH = 38;
              const imgX = cx + (cw - imgW) / 2;
              const imgY = rowY + (rowHeight - imgH) / 2;
              doc.addImage(imgData, 'PNG', imgX, imgY, imgW, imgH);
            } catch {
              // Graceful fallback if image decoding fails
            }
          }

          cx += cw;
        }
      }
    }

    const cleanBatchName = batchName.replace(/[^a-zA-Z0-9_-]/g, '_');
    doc.save(`Students_List_${cleanBatchName}_${Date.now()}.pdf`);
  },
};
