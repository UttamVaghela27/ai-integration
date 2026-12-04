import mongoose from 'mongoose';

const userSettingsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    selectedProvider: {
      type: String,
      enum: ['openai', 'nvidia', 'openrouter'],
      default: 'openrouter',
    },
    selectedModel: {
      type: String,
      default: '',
      trim: true,
    },
    theme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'dark',
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSettingsSchema.pre('save', function updateTimestamp(next) {
  this.updatedAt = new Date();
  next();
});

export const UserSettings = mongoose.model('UserSettings', userSettingsSchema);
