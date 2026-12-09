import XLSX from 'xlsx';
import Student from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';
import { STUDENT_STATUS } from '../utils/constants.js';

const REQUIRED_COLUMNS = ['Roll Number', 'Name', 'Year', 'Branch'];

function normalizeHeader(value) {
  return String(value ?? '').trim();
}

export function buildStudentTemplateBuffer() {
  const sampleData = [
    { 'Roll Number': '23IT001', Name: 'Rahul Kumar', Year: 3, Branch: 'IT' },
    { 'Roll Number': '23CS002', Name: 'Kiran Kumar', Year: 2, Branch: 'CSE' },
    { 'Roll Number': '24EC003', Name: 'Suresh', Year: 1, Branch: 'ECE' },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData, { header: REQUIRED_COLUMNS });
  worksheet['!cols'] = [{ wch: 16 }, { wch: 24 }, { wch: 8 }, { wch: 12 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

export function parseAndValidateExcelBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new ApiError(400, 'The uploaded Excel file contains no worksheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  if (!matrix || matrix.length === 0) {
    throw new ApiError(400, 'The uploaded Excel worksheet is empty.');
  }

  const rawHeaders = matrix[0].map(normalizeHeader);
  const nonEmptyHeaders = rawHeaders.filter(Boolean);

  const missingColumns = REQUIRED_COLUMNS.filter((col) => !nonEmptyHeaders.includes(col));
  if (missingColumns.length > 0) {
    throw new ApiError(
      400,
      `Missing mandatory column(s): ${missingColumns.join(', ')}. Expected columns: ${REQUIRED_COLUMNS.join(', ')}.`
    );
  }

  const extraColumns = nonEmptyHeaders.filter((col) => !REQUIRED_COLUMNS.includes(col));
  if (extraColumns.length > 0) {
    throw new ApiError(
      400,
      `Unexpected column(s): ${extraColumns.join(', ')}. Standard import must contain only: ${REQUIRED_COLUMNS.join(', ')}.`
    );
  }

  const colIndex = {};
  REQUIRED_COLUMNS.forEach((col) => {
    colIndex[col] = rawHeaders.indexOf(col);
  });

  const rows = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const rowArr = matrix[i];
    const rollNumber = String(rowArr[colIndex['Roll Number']] ?? '').trim().toUpperCase();
    const name = String(rowArr[colIndex.Name] ?? '').trim();
    const yearRaw = String(rowArr[colIndex.Year] ?? '').trim();
    const branch = String(rowArr[colIndex.Branch] ?? '').trim().toUpperCase();

    // Skip completely blank trailing lines
    if (!rollNumber && !name && !yearRaw && !branch) {
      continue;
    }

    rows.push({
      rowNumber: i + 1,
      rollNumber,
      name,
      yearRaw,
      branch,
    });
  }

  if (rows.length === 0) {
    throw new ApiError(400, 'No student data rows found in the uploaded Excel file.');
  }

  return rows;
}

export async function validateImportRows(rows) {
  const rollNumbers = [...new Set(rows.map((r) => r.rollNumber).filter(Boolean))];
  const existingStudents = await Student.find({ rollNumber: { $in: rollNumbers } })
    .select('rollNumber')
    .lean();
  const existingSet = new Set(existingStudents.map((s) => s.rollNumber.toUpperCase()));

  const seenInFile = new Set();
  const validRows = [];
  const duplicateRows = [];
  const invalidRows = [];

  for (const row of rows) {
    const rollNumber = String(row.rollNumber ?? '').trim().toUpperCase();
    const name = String(row.name ?? '').trim();
    const yearValue = row.year !== undefined ? row.year : row.yearRaw;
    const branch = String(row.branch ?? '').trim().toUpperCase();
    const rowNumber = row.rowNumber || 0;

    const missing = [];
    if (!rollNumber) missing.push('Roll Number');
    if (!name) missing.push('Name');
    if (yearValue === '' || yearValue === null || yearValue === undefined) missing.push('Year');
    if (!branch) missing.push('Branch');

    if (missing.length > 0) {
      invalidRows.push({
        rowNumber,
        rollNumber,
        name,
        year: yearValue,
        branch,
        category: 'invalid',
        reason: `Missing mandatory field(s): ${missing.join(', ')}`,
      });
      continue;
    }

    const parsedYear = Number(yearValue);
    if (!Number.isInteger(parsedYear) || parsedYear < 1 || parsedYear > 4) {
      invalidRows.push({
        rowNumber,
        rollNumber,
        name,
        year: yearValue,
        branch,
        category: 'invalid',
        reason: 'Year must be a whole number between 1 and 4',
      });
      continue;
    }

    if (seenInFile.has(rollNumber)) {
      duplicateRows.push({
        rowNumber,
        rollNumber,
        name,
        year: parsedYear,
        branch,
        category: 'duplicate',
        reason: 'Duplicate Roll Number within Excel file',
      });
      continue;
    }
    seenInFile.add(rollNumber);

    if (existingSet.has(rollNumber)) {
      duplicateRows.push({
        rowNumber,
        rollNumber,
        name,
        year: parsedYear,
        branch,
        category: 'duplicate',
        reason: 'Student with this Roll Number already exists in database',
      });
      continue;
    }

    validRows.push({
      rowNumber,
      rollNumber,
      name,
      year: parsedYear,
      branch,
      status: STUDENT_STATUS.ACTIVE,
    });
  }

  return {
    summary: {
      totalRows: rows.length,
      validCount: validRows.length,
      rejectedCount: duplicateRows.length + invalidRows.length,
      duplicateCount: duplicateRows.length,
      invalidCount: invalidRows.length,
    },
    validRows,
    duplicateRows,
    invalidRows,
  };
}

export function buildStudentsExportBuffer(students) {
  const rows = students.map((s) => ({
    'Roll Number': s.rollNumber,
    Name: s.name,
    Year: s.year,
    Branch: s.branch,
    Status: s.status,
    'Created At': s.createdAt ? new Date(s.createdAt).toISOString().split('T')[0] : '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 24 },
    { wch: 8 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

export function buildPaymentsExportBuffer(payments) {
  const rows = payments.map((p) => ({
    'Receipt Number': p.receiptNumber,
    'Payment ID': p.paymentId,
    'Roll Number': p.studentId?.rollNumber || '',
    'Student Name': p.studentId?.name || '',
    'Fee Period': p.feeRecordId ? `${p.feeRecordId.feeMonth}/${p.feeRecordId.feeYear}` : '',
    Type: p.type,
    Method: p.paymentMethod,
    Amount: p.amount,
    Status: p.status,
    Reference: p.transactionReference || '',
    'Payment Date': p.paymentDate ? new Date(p.paymentDate).toISOString().split('T')[0] : '',
    'Recorded By': p.recordedBy?.name || '',
    'Reversal Reason': p.reversalReason || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 20 },
    { wch: 20 },
    { wch: 14 },
    { wch: 22 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 24 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Payments');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

export function buildDuesExportBuffer(dues) {
  const rows = dues.map((d) => ({
    'Roll Number': d.studentId?.rollNumber || '',
    'Student Name': d.studentId?.name || '',
    Year: d.studentId?.year || '',
    Branch: d.studentId?.branch || '',
    'Fee Month': `${d.feeMonth}/${d.feeYear}`,
    'Total Fee': d.totalFeeAmount,
    Paid: d.paidAmount,
    Outstanding: d.outstandingAmount,
    'Due Date': d.dueDate ? new Date(d.dueDate).toISOString().split('T')[0] : '',
    Status: d.status,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Pending Dues');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

export function buildMonthlyCollectionExportBuffer(rows) {
  const formatted = rows.map((r) => ({
    Month: `${r.monthName} ${r.feeYear}`,
    'Students Billed': r.studentCount,
    'Total Billed': r.totalBilled,
    'Total Collected': r.totalCollected,
    'Total Outstanding': r.totalOutstanding,
    'Collection Rate (%)': r.collectionRate,
    Paid: r.paidCount,
    'Partially Paid': r.partialCount,
    Pending: r.pendingCount,
    Overdue: r.overdueCount,
  }));

  const worksheet = XLSX.utils.json_to_sheet(formatted);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Monthly Collection');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}
