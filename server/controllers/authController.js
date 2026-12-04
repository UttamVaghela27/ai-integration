import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../models/User.js';
import { UserSettings } from '../models/UserSettings.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function signToken(userId) {
  return jwt.sign({ id: userId }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    throw new AppError('Name must be at least 2 characters long.', 400, 'VALIDATION_ERROR');
  }
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
  });

  const settings = await UserSettings.create({
    user: user._id,
    selectedProvider: 'openrouter',
    selectedModel: '',
    theme: 'dark',
  });

  const token = signToken(user._id);

  res.status(201).json({
    success: true,
    data: {
      token,
      user: user.toJSON(),
      settings: settings.toJSON(),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    throw new AppError('Email and password are required.', 400, 'VALIDATION_ERROR');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  let settings = await UserSettings.findOne({ user: user._id });
  if (!settings) {
    settings = await UserSettings.create({
      user: user._id,
      selectedProvider: 'openrouter',
      selectedModel: '',
      theme: 'dark',
    });
  }

  const token = signToken(user._id);

  res.status(200).json({
    success: true,
    data: {
      token,
      user: user.toJSON(),
      settings: settings.toJSON(),
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
});
