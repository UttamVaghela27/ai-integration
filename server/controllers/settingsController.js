import { UserSettings } from '../models/UserSettings.js';
import { getProviderInstance } from '../services/modelService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getSettings = asyncHandler(async (req, res) => {
  let settings = await UserSettings.findOne({ user: req.user._id });
  if (!settings) {
    settings = await UserSettings.create({
      user: req.user._id,
      selectedProvider: 'openrouter',
      selectedModel: '',
      theme: 'dark',
    });
  }

  res.status(200).json({
    success: true,
    data: {
      settings: settings.toJSON(),
    },
  });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const { selectedProvider, selectedModel, theme } = req.body || {};

  let settings = await UserSettings.findOne({ user: req.user._id });
  if (!settings) {
    settings = new UserSettings({ user: req.user._id });
  }

  if (selectedProvider !== undefined) {
    getProviderInstance(selectedProvider);
    if (settings.selectedProvider !== selectedProvider && selectedModel === undefined) {
      // Clear stale model from previous provider when provider changes without specifying a new model
      settings.selectedModel = '';
    }
    settings.selectedProvider = selectedProvider;
  }

  if (selectedModel !== undefined) {
    if (typeof selectedModel !== 'string') {
      throw new AppError('selectedModel must be a string.', 400, 'VALIDATION_ERROR');
    }
    settings.selectedModel = selectedModel.trim();
  }

  if (theme !== undefined) {
    if (!['light', 'dark'].includes(theme)) {
      throw new AppError('Theme must be either "light" or "dark".', 400, 'VALIDATION_ERROR');
    }
    settings.theme = theme;
  }

  await settings.save();

  res.status(200).json({
    success: true,
    data: {
      settings: settings.toJSON(),
    },
  });
});
