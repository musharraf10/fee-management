import Student from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AUDIT_ACTIONS, AUDIT_MODULES, STUDENT_STATUS } from '../utils/constants.js';
import { createAuditLog, getClientIp } from '../services/auditLog.service.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listStudents = asyncHandler(async (req, res) => {
  const {
    search = '',
    year = '',
    branch = '',
    status = '',
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const query = {};
  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    query.$or = [{ rollNumber: regex }, { name: regex }];
  }
  if (year !== '' && year !== undefined) {
    const parsedYear = Number(year);
    if (Number.isInteger(parsedYear) && parsedYear >= 1 && parsedYear <= 4) {
      query.year = parsedYear;
    }
  }
  if (branch && String(branch).trim()) {
    query.branch = String(branch).trim().toUpperCase();
  }
  if (status && Object.values(STUDENT_STATUS).includes(status)) {
    query.status = status;
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const allowedSortFields = new Set(['rollNumber', 'name', 'year', 'branch', 'status', 'createdAt']);
  const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const sortDir = sortOrder === 'asc' ? 1 : -1;

  const [students, total, totalStudentsCount, branches] = await Promise.all([
    Student.find(query)
      .sort({ [sortField]: sortDir, _id: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Student.countDocuments(query),
    Student.countDocuments({}),
    Student.distinct('branch'),
  ]);

  res.json({
    success: true,
    data: {
      students,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
      totalStudentsCount,
      branches: branches.filter(Boolean).sort(),
    },
  });
});

export const createStudent = asyncHandler(async (req, res) => {
  const rollNumber = String(req.body.rollNumber).trim().toUpperCase();
  const name = String(req.body.name).trim();
  const year = Number(req.body.year);
  const branch = String(req.body.branch).trim().toUpperCase();
  const status = req.body.status || STUDENT_STATUS.ACTIVE;

  const existing = await Student.findOne({ rollNumber });
  if (existing) {
    throw new ApiError(409, `Student with Roll Number ${rollNumber} already exists.`);
  }

  const student = await Student.create({
    rollNumber,
    name,
    year,
    branch,
    status,
  });

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.STUDENT_CREATE,
    module: AUDIT_MODULES.STUDENT,
    description: `Created student ${student.rollNumber} (${student.name})`,
    recordId: student._id,
    newValues: {
      rollNumber: student.rollNumber,
      name: student.name,
      year: student.year,
      branch: student.branch,
      status: student.status,
    },
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.status(201).json({
    success: true,
    message: 'Student created successfully.',
    data: { student },
  });
});

export const getStudentById = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id).lean();
  if (!student) {
    throw new ApiError(404, 'Student not found.');
  }

  res.json({
    success: true,
    data: { student },
  });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) {
    throw new ApiError(404, 'Student not found.');
  }

  const previousValues = {
    rollNumber: student.rollNumber,
    name: student.name,
    year: student.year,
    branch: student.branch,
    status: student.status,
  };

  if (req.body.rollNumber !== undefined) {
    const nextRoll = String(req.body.rollNumber).trim().toUpperCase();
    if (nextRoll !== student.rollNumber) {
      const duplicate = await Student.findOne({ rollNumber: nextRoll, _id: { $ne: student._id } });
      if (duplicate) {
        throw new ApiError(409, `Roll Number ${nextRoll} is already assigned to another student.`);
      }
      student.rollNumber = nextRoll;
    }
  }
  if (req.body.name !== undefined) {
    student.name = String(req.body.name).trim();
  }
  if (req.body.year !== undefined) {
    student.year = Number(req.body.year);
  }
  if (req.body.branch !== undefined) {
    student.branch = String(req.body.branch).trim().toUpperCase();
  }
  if (req.body.status !== undefined) {
    student.status = req.body.status;
  }

  await student.save();

  const newValues = {
    rollNumber: student.rollNumber,
    name: student.name,
    year: student.year,
    branch: student.branch,
    status: student.status,
  };

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.STUDENT_UPDATE,
    module: AUDIT_MODULES.STUDENT,
    description: `Updated student ${student.rollNumber} (${student.name})`,
    recordId: student._id,
    previousValues,
    newValues,
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.json({
    success: true,
    message: 'Student updated successfully.',
    data: { student },
  });
});

export const deactivateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) {
    throw new ApiError(404, 'Student not found.');
  }

  if (student.status === STUDENT_STATUS.INACTIVE) {
    return res.json({
      success: true,
      message: 'Student is already inactive.',
      data: { student },
    });
  }

  const previousStatus = student.status;
  student.status = STUDENT_STATUS.INACTIVE;
  await student.save();

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.STUDENT_DEACTIVATE,
    module: AUDIT_MODULES.STUDENT,
    description: `Deactivated student ${student.rollNumber} (${student.name})`,
    recordId: student._id,
    previousValues: { status: previousStatus },
    newValues: { status: student.status },
    reason: req.body?.reason ? String(req.body.reason).trim() : null,
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.json({
    success: true,
    message: 'Student deactivated successfully.',
    data: { student },
  });
});
