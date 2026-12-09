import jwt from "jsonwebtoken";
import env from "../config/env.js";
import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AUDIT_ACTIONS, AUDIT_MODULES } from "../utils/constants.js";
import { createAuditLog, getClientIp } from "../services/auditLog.service.js";
import { extractTokenFromRequest } from "../middleware/auth.middleware.js";

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "none",
    secure: env.nodeEnv === "production",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/",
  };
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );
}

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const ipAddress = getClientIp(req);

  const user = await User.findOne({ email: email.toLowerCase() }).select(
    "+passwordHash",
  );

  if (!user || !user.isActive) {
    await createAuditLog({
      userId: user?._id || null,
      userName: email,
      userRole: user?.role || null,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      module: AUDIT_MODULES.AUTH,
      description: `Failed login attempt for ${email}${user && !user.isActive ? " (inactive account)" : ""}`,
      ipAddress,
      status: "Failure",
    });
    throw new ApiError(401, "Invalid email or password.");
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    await createAuditLog({
      user,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      module: AUDIT_MODULES.AUTH,
      description: `Failed login attempt (invalid password) for ${user.email}`,
      recordId: user._id,
      ipAddress,
      status: "Failure",
    });
    throw new ApiError(401, "Invalid email or password.");
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);
  res.cookie(env.cookieName, token, getCookieOptions());

  await createAuditLog({
    user,
    action: AUDIT_ACTIONS.LOGIN,
    module: AUDIT_MODULES.AUTH,
    description: `${user.name} (${user.role}) logged in`,
    recordId: user._id,
    ipAddress,
    status: "Success",
  });

  res.json({
    success: true,
    message: "Login successful.",
    data: {
      user: user.toSafeJSON(),
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const ipAddress = getClientIp(req);
  let actor = req.user || null;

  if (!actor) {
    const token = extractTokenFromRequest(req);
    if (token) {
      try {
        const decoded = jwt.verify(token, env.jwtSecret);
        if (decoded?.sub) {
          actor = await User.findById(decoded.sub);
        }
      } catch {
        // Ignore expired/invalid token during logout
      }
    }
  }

  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: "none",
    secure: env.nodeEnv === "production",
    path: "/",
  });

  if (actor) {
    await createAuditLog({
      user: actor,
      action: AUDIT_ACTIONS.LOGOUT,
      module: AUDIT_MODULES.AUTH,
      description: `${actor.name} (${actor.role}) logged out`,
      recordId: actor._id,
      ipAddress,
      status: "Success",
    });
  }

  res.json({
    success: true,
    message: "Logged out successfully.",
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
    },
  });
});

export const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json({
    success: true,
    data: {
      users: users.map((u) => u.toSafeJSON()),
    },
  });
});

export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, "A user with this email already exists.");
  }

  const passwordHash = await User.hashPassword(password);
  const created = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    role,
    isActive: true,
  });

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.SETTINGS_UPDATE,
    module: AUDIT_MODULES.SETTINGS,
    description: `Created ${role} account for ${created.email}`,
    recordId: created._id,
    newValues: { name: created.name, email: created.email, role: created.role },
    ipAddress: getClientIp(req),
    status: "Success",
  });

  res.status(201).json({
    success: true,
    message: "User account created successfully.",
    data: {
      user: created.toSafeJSON(),
    },
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (req.user._id.toString() === id && !isActive) {
    throw new ApiError(
      400,
      "You cannot deactivate your own currently logged-in account.",
    );
  }

  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  const prev = { isActive: user.isActive };
  user.isActive = isActive;
  await user.save();

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.SETTINGS_UPDATE,
    module: AUDIT_MODULES.SETTINGS,
    description: `${isActive ? "Activated" : "Deactivated"} user account ${user.email}`,
    recordId: user._id,
    previousValues: prev,
    newValues: { isActive: user.isActive },
    ipAddress: getClientIp(req),
    status: "Success",
  });

  res.json({
    success: true,
    message: `User account ${isActive ? "activated" : "deactivated"}.`,
    data: {
      user: user.toSafeJSON(),
    },
  });
});
