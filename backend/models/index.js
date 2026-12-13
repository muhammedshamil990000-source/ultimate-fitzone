const path = require('path');
const fs = require('fs');
const { Sequelize, DataTypes, Op, fn, col } = require('sequelize');

const ROLES = ['admin', 'owner', 'trainer', 'member'];
const FITNESS_PLANS = ['none', 'silver', 'gold', 'premium'];
const PRODUCT_CATEGORIES = ['protein', 'supplements', 'equipment', 'accessories'];
const DIET_CATEGORIES = ['weight_loss', 'muscle_gain', 'maintenance', 'custom'];
const WORKOUT_TIME_SLOTS = ['morning', 'afternoon', 'evening'];
const PAYMENT_METHODS = ['upi', 'credit_card', 'debit_card', 'net_banking'];

function storagePath() {
  const rel = process.env.SQLITE_PATH || path.join(__dirname, '..', 'data', 'ufz.sqlite');
  const abs = path.isAbsolute(rel) ? rel : path.join(__dirname, '..', rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  return abs;
}

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: storagePath(),
  logging: false,
  define: { underscored: false, timestamps: true },
});

const User = sequelize.define(
  'User',
  {
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    firstName: { type: DataTypes.STRING, allowNull: false },
    lastName: { type: DataTypes.STRING, allowNull: false },
    phone: { type: DataTypes.STRING, defaultValue: '' },
    role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'member' },
    avatar: { type: DataTypes.STRING, defaultValue: '' },
    emailVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
    emailVerificationToken: { type: DataTypes.STRING, allowNull: true },
    passwordResetToken: { type: DataTypes.STRING, allowNull: true },
    passwordResetExpires: { type: DataTypes.DATE, allowNull: true },
    fitnessPlan: { type: DataTypes.STRING, defaultValue: 'none' },
    assignedTrainerId: { type: DataTypes.INTEGER, allowNull: true },
    gymId: { type: DataTypes.INTEGER, allowNull: true },
    preferredWorkoutSlot: { type: DataTypes.STRING, allowNull: true },
    membershipPaymentStatus: { type: DataTypes.STRING, defaultValue: 'none' },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
    lastLoginAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: 'users',
    defaultScope: {
      attributes: {
        exclude: ['password', 'emailVerificationToken', 'passwordResetToken', 'passwordResetExpires'],
      },
    },
    indexes: [{ fields: ['role', 'gymId'] }],
    hooks: {
      beforeValidate(user) {
        if (user.email) user.email = String(user.email).toLowerCase().trim();
      },
    },
  }
);

User.prototype.toJSON = function toJSON() {
  const obj = this.get({ plain: true });
  delete obj.password;
  delete obj.emailVerificationToken;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  return obj;
};

const Gym = sequelize.define(
  'Gym',
  {
    name: { type: DataTypes.STRING, allowNull: false },
    ownerId: { type: DataTypes.INTEGER, allowNull: false },
    address: { type: DataTypes.STRING, defaultValue: '' },
    city: { type: DataTypes.STRING, defaultValue: '' },
    description: { type: DataTypes.STRING, defaultValue: '' },
    subscriptionTiers: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {
        silver: { price: 2499, active: true },
        gold: { price: 4999, active: true },
        premium: { price: 8299, active: true },
      },
    },
  },
  { tableName: 'gyms', indexes: [{ fields: ['ownerId'] }] }
);

const Product = sequelize.define(
  'Product',
  {
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.STRING, defaultValue: '' },
    category: { type: DataTypes.STRING, allowNull: false },
    price: { type: DataTypes.FLOAT, allowNull: false },
    stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    image: { type: DataTypes.STRING, defaultValue: '' },
    gymId: { type: DataTypes.INTEGER, allowNull: false },
    createdById: { type: DataTypes.INTEGER, allowNull: false },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'store_items', indexes: [{ fields: ['gymId', 'category'] }] }
);

const Order = sequelize.define(
  'Order',
  {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    gymId: { type: DataTypes.INTEGER, allowNull: false },
    items: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    subtotal: { type: DataTypes.FLOAT, allowNull: false },
    tax: { type: DataTypes.FLOAT, defaultValue: 0 },
    total: { type: DataTypes.FLOAT, allowNull: false },
    status: { type: DataTypes.STRING, defaultValue: 'pending' },
    paymentProvider: { type: DataTypes.STRING, defaultValue: 'stripe_placeholder' },
    paymentReference: { type: DataTypes.STRING, defaultValue: '' },
    shippingAddress: { type: DataTypes.STRING, defaultValue: '' },
  },
  { tableName: 'orders', indexes: [{ fields: ['userId', 'createdAt'] }, { fields: ['gymId', 'status'] }] }
);

const TrainerProfile = sequelize.define(
  'TrainerProfile',
  {
    userId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    gymId: { type: DataTypes.INTEGER, allowNull: false },
    bio: { type: DataTypes.STRING, defaultValue: '' },
    specialties: { type: DataTypes.JSON, defaultValue: [] },
    certifications: { type: DataTypes.JSON, defaultValue: [] },
    yearsExperience: { type: DataTypes.INTEGER, defaultValue: 0 },
    profilePhoto: { type: DataTypes.STRING, defaultValue: '' },
    contactDetails: { type: DataTypes.JSON, defaultValue: {} },
    availableTimings: { type: DataTypes.JSON, defaultValue: [] },
  },
  { tableName: 'trainers', indexes: [{ fields: ['gymId'] }] }
);

const Notification = sequelize.define(
  'Notification',
  {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING, allowNull: false },
    body: { type: DataTypes.STRING, defaultValue: '' },
    type: { type: DataTypes.STRING, defaultValue: 'info' },
    read: { type: DataTypes.BOOLEAN, defaultValue: false },
    meta: { type: DataTypes.JSON, defaultValue: {} },
  },
  { tableName: 'notifications', indexes: [{ fields: ['userId', 'read', 'createdAt'] }] }
);

const ActivityLog = sequelize.define(
  'ActivityLog',
  {
    actorId: { type: DataTypes.INTEGER, allowNull: true },
    action: { type: DataTypes.STRING, allowNull: false },
    resource: { type: DataTypes.STRING, defaultValue: '' },
    resourceId: { type: DataTypes.STRING, defaultValue: '' },
    details: { type: DataTypes.JSON, defaultValue: {} },
    ip: { type: DataTypes.STRING, defaultValue: '' },
  },
  { tableName: 'activity_logs', indexes: [{ fields: ['createdAt'] }, { fields: ['actorId', 'createdAt'] }] }
);

const Attendance = sequelize.define(
  'Attendance',
  {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    scheduleId: { type: DataTypes.INTEGER, allowNull: true },
    date: { type: DataTypes.DATE, allowNull: false },
    present: { type: DataTypes.BOOLEAN, defaultValue: true },
    checkInAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    notes: { type: DataTypes.STRING, defaultValue: '' },
  },
  { tableName: 'attendances', indexes: [{ fields: ['userId', 'date'] }] }
);

const Schedule = sequelize.define(
  'Schedule',
  {
    trainerId: { type: DataTypes.INTEGER, allowNull: false },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    gymId: { type: DataTypes.INTEGER, allowNull: true },
    title: { type: DataTypes.STRING, defaultValue: 'Training session' },
    startAt: { type: DataTypes.DATE, allowNull: false },
    endAt: { type: DataTypes.DATE, allowNull: false },
    type: { type: DataTypes.STRING, defaultValue: 'workout' },
    notes: { type: DataTypes.STRING, defaultValue: '' },
    status: { type: DataTypes.STRING, defaultValue: 'scheduled' },
    timeSlot: { type: DataTypes.STRING, allowNull: true },
  },
  { tableName: 'schedules', indexes: [{ fields: ['userId', 'startAt'] }, { fields: ['trainerId', 'startAt'] }] }
);

const Message = sequelize.define(
  'Message',
  {
    fromId: { type: DataTypes.INTEGER, allowNull: false },
    toId: { type: DataTypes.INTEGER, allowNull: false },
    body: { type: DataTypes.STRING(5000), allowNull: false },
    read: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  { tableName: 'messages', indexes: [{ fields: ['fromId', 'toId', 'createdAt'] }] }
);

const Progress = sequelize.define(
  'Progress',
  {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    weightKg: { type: DataTypes.FLOAT, allowNull: true },
    heightCm: { type: DataTypes.FLOAT, allowNull: true },
    bmi: { type: DataTypes.FLOAT, allowNull: true },
    bodyFatPercent: { type: DataTypes.FLOAT, allowNull: true },
    notes: { type: DataTypes.STRING, defaultValue: '' },
    recordedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: 'progress_records', indexes: [{ fields: ['userId', 'recordedAt'] }] }
);

const WorkoutPlan = sequelize.define(
  'WorkoutPlan',
  {
    title: { type: DataTypes.STRING, allowNull: false },
    trainerId: { type: DataTypes.INTEGER, allowNull: false },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    gymId: { type: DataTypes.INTEGER, allowNull: true },
    exercises: { type: DataTypes.JSON, defaultValue: [] },
    dietNotes: { type: DataTypes.STRING, defaultValue: '' },
    durationWeeks: { type: DataTypes.INTEGER, defaultValue: 4 },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'workout_plans', indexes: [{ fields: ['trainerId'] }, { fields: ['userId'] }] }
);

const DietPlan = sequelize.define(
  'DietPlan',
  {
    title: { type: DataTypes.STRING, allowNull: false },
    category: { type: DataTypes.STRING, allowNull: false },
    trainerId: { type: DataTypes.INTEGER, allowNull: true },
    userId: { type: DataTypes.INTEGER, allowNull: true },
    gymId: { type: DataTypes.INTEGER, allowNull: true },
    description: { type: DataTypes.TEXT, defaultValue: '' },
    meals: { type: DataTypes.JSON, defaultValue: [] },
    isTemplate: { type: DataTypes.BOOLEAN, defaultValue: false },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'diet_plans', indexes: [{ fields: ['userId'] }, { fields: ['category'] }] }
);

const Payment = sequelize.define(
  'Payment',
  {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    gymId: { type: DataTypes.INTEGER, allowNull: true },
    amount: { type: DataTypes.FLOAT, allowNull: false },
    method: { type: DataTypes.STRING, allowNull: false },
    purpose: { type: DataTypes.STRING, defaultValue: 'membership' },
    status: { type: DataTypes.STRING, defaultValue: 'pending' },
    membershipTier: { type: DataTypes.STRING, allowNull: true },
    reference: { type: DataTypes.STRING, defaultValue: '' },
    meta: { type: DataTypes.JSON, defaultValue: {} },
  },
  { tableName: 'payments', indexes: [{ fields: ['userId', 'createdAt'] }, { fields: ['gymId'] }] }
);

const GymExpense = sequelize.define(
  'GymExpense',
  {
    gymId: { type: DataTypes.INTEGER, allowNull: false },
    recordedById: { type: DataTypes.INTEGER, allowNull: true },
    amount: { type: DataTypes.FLOAT, allowNull: false },
    category: { type: DataTypes.STRING, defaultValue: 'general' },
    description: { type: DataTypes.STRING, defaultValue: '' },
  },
  { tableName: 'gym_expenses', indexes: [{ fields: ['gymId', 'createdAt'] }] }
);

/** Member journal entries on the workout calendar (one row per user per calendar day). */
const WorkoutCalendarNote = sequelize.define(
  'WorkoutCalendarNote',
  {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    date: { type: DataTypes.STRING(10), allowNull: false },
    note: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  {
    tableName: 'workout_calendar_notes',
    indexes: [{ unique: true, fields: ['userId', 'date'] }],
  }
);

const PlatformSettings = sequelize.define(
  'PlatformSettings',
  {
    key: { type: DataTypes.STRING, allowNull: false, unique: true },
    value: { type: DataTypes.JSON, allowNull: false },
    updatedById: { type: DataTypes.INTEGER, allowNull: true },
  },
  { tableName: 'platform_settings' }
);

// Associations
User.belongsTo(User, { as: 'assignedTrainer', foreignKey: 'assignedTrainerId' });
User.belongsTo(Gym, { as: 'gym', foreignKey: 'gymId' });
Gym.belongsTo(User, { as: 'owner', foreignKey: 'ownerId' });
Product.belongsTo(Gym, { as: 'gym', foreignKey: 'gymId' });
Product.belongsTo(User, { as: 'creator', foreignKey: 'createdById' });
Order.belongsTo(User, { as: 'user', foreignKey: 'userId' });
Order.belongsTo(Gym, { as: 'gym', foreignKey: 'gymId' });
TrainerProfile.belongsTo(User, { as: 'user', foreignKey: 'userId' });
TrainerProfile.belongsTo(Gym, { as: 'gym', foreignKey: 'gymId' });
User.hasOne(TrainerProfile, { foreignKey: 'userId', as: 'trainerProfile' });
ActivityLog.belongsTo(User, { as: 'actor', foreignKey: 'actorId' });
PlatformSettings.belongsTo(User, { as: 'updatedBy', foreignKey: 'updatedById' });
Schedule.belongsTo(User, { as: 'trainer', foreignKey: 'trainerId' });
Schedule.belongsTo(User, { as: 'user', foreignKey: 'userId' });
Message.belongsTo(User, { as: 'from', foreignKey: 'fromId' });
Message.belongsTo(User, { as: 'to', foreignKey: 'toId' });
WorkoutPlan.belongsTo(User, { as: 'trainer', foreignKey: 'trainerId' });
WorkoutPlan.belongsTo(User, { as: 'user', foreignKey: 'userId' });
DietPlan.belongsTo(User, { as: 'trainer', foreignKey: 'trainerId' });
DietPlan.belongsTo(User, { as: 'member', foreignKey: 'userId' });
DietPlan.belongsTo(Gym, { as: 'gym', foreignKey: 'gymId' });
Payment.belongsTo(User, { as: 'user', foreignKey: 'userId' });
Payment.belongsTo(Gym, { as: 'gym', foreignKey: 'gymId' });
GymExpense.belongsTo(Gym, { as: 'gym', foreignKey: 'gymId' });
GymExpense.belongsTo(User, { as: 'recordedBy', foreignKey: 'recordedById' });
WorkoutCalendarNote.belongsTo(User, { as: 'user', foreignKey: 'userId' });
User.hasMany(WorkoutCalendarNote, { foreignKey: 'userId', as: 'workoutCalendarNotes' });

module.exports = {
  sequelize,
  Op,
  fn,
  col,
  User,
  Gym,
  Product,
  Order,
  TrainerProfile,
  Notification,
  ActivityLog,
  Attendance,
  Schedule,
  Message,
  Progress,
  WorkoutPlan,
  DietPlan,
  Payment,
  GymExpense,
  WorkoutCalendarNote,
  PlatformSettings,
  ROLES,
  FITNESS_PLANS,
  PRODUCT_CATEGORIES,
  DIET_CATEGORIES,
  WORKOUT_TIME_SLOTS,
  PAYMENT_METHODS,
};
