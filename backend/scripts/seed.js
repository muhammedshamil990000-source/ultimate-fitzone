require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const { connectDB } = require('../config/db');
const { User, Gym, TrainerProfile, Product, sequelize, DietPlan, GymExpense } = require('../models');

async function run() {
  await connectDB();
  const adminEmail = 'admin@ultimatefitzone.com';
  if (!(await User.findOne({ where: { email: adminEmail } }))) {
    const pass = await bcrypt.hash('Admin123!', 12);
    await User.create({
      email: adminEmail,
      password: pass,
      firstName: 'System',
      lastName: 'Admin',
      role: 'admin',
      emailVerified: true,
    });
    console.log('Created admin:', adminEmail, '/ Admin123!');
  }

  const ownerEmail = 'owner@ultimatefitzone.com';
  let owner = await User.findOne({ where: { email: ownerEmail } });
  if (!owner) {
    const pass = await bcrypt.hash('Owner123!', 12);
    owner = await User.create({
      email: ownerEmail,
      password: pass,
      firstName: 'Alex',
      lastName: 'Rivera',
      role: 'owner',
      emailVerified: true,
    });
    const gym = await Gym.create({
      name: 'Iron Pulse Gym',
      ownerId: owner.id,
      city: 'Demo City',
      address: '100 Fitness Ave',
    });
    owner.gymId = gym.id;
    await owner.save();
    console.log('Created owner:', ownerEmail, '/ Owner123!');
  }

  owner = await User.findOne({ where: { email: ownerEmail } });
  const gym = await Gym.findOne({ where: { ownerId: owner.id } });
  const trainerEmail = 'trainer@ultimatefitzone.com';
  let trainer = await User.findOne({ where: { email: trainerEmail } });
  if (!trainer && gym) {
    const pass = await bcrypt.hash('Trainer123!', 12);
    trainer = await User.create({
      email: trainerEmail,
      password: pass,
      firstName: 'Jordan',
      lastName: 'Lee',
      role: 'trainer',
      gymId: gym.id,
      emailVerified: true,
    });
    await TrainerProfile.create({
      userId: trainer.id,
      gymId: gym.id,
      bio: 'Strength & conditioning specialist',
      specialties: ['HIIT', 'Strength'],
      yearsExperience: 5,
    });
    console.log('Created trainer:', trainerEmail, '/ Trainer123!');
  }
  trainer = await User.findOne({ where: { email: trainerEmail } });

  const userEmail = 'user@ultimatefitzone.com';
  if (!(await User.findOne({ where: { email: userEmail } })) && trainer && gym) {
    const pass = await bcrypt.hash('User123!', 12);
    await User.create({
      email: userEmail,
      password: pass,
      firstName: 'Sam',
      lastName: 'Taylor',
      role: 'member',
      gymId: gym.id,
      assignedTrainerId: trainer.id,
      fitnessPlan: 'gold',
      emailVerified: true,
    });
    console.log('Created user:', userEmail, '/ User123!');
  }

  if (gym && (await Product.count({ where: { gymId: gym.id } })) === 0) {
    await Product.bulkCreate([
      {
        name: 'Whey Protein Isolate',
        description: '25g protein per serving',
        category: 'protein',
        price: 4199,
        stock: 40,
        image: 'https://picsum.photos/seed/whey/800/600',
        gymId: gym.id,
        createdById: owner.id,
      },
      {
        name: 'Pre-Workout Energy',
        description: 'Focus and endurance blend',
        category: 'supplements',
        price: 2899,
        stock: 25,
        image: 'https://picsum.photos/seed/preworkout/800/600',
        gymId: gym.id,
        createdById: owner.id,
      },
      {
        name: 'Adjustable Dumbbells',
        description: '5–25 kg pair',
        category: 'equipment',
        price: 16599,
        stock: 8,
        image: 'https://picsum.photos/seed/dumbbells/800/600',
        gymId: gym.id,
        createdById: owner.id,
      },
      {
        name: 'Lifting Straps',
        description: 'Heavy-duty cotton',
        category: 'accessories',
        price: 1649,
        stock: 60,
        image: 'https://picsum.photos/seed/straps/800/600',
        gymId: gym.id,
        createdById: owner.id,
      },
    ]);
    console.log('Seeded demo products');
  }

  if ((await DietPlan.count({ where: { isTemplate: true } })) === 0) {
    await DietPlan.bulkCreate([
      {
        title: 'Weight Loss — Calorie Deficit',
        category: 'weight_loss',
        description: 'High protein, moderate carb template for steady fat loss.',
        meals: [
          { name: 'Breakfast', items: ['Oats + berries + egg whites'] },
          { name: 'Lunch', items: ['Grilled chicken salad, olive oil dressing'] },
          { name: 'Dinner', items: ['Fish, steamed vegetables, quinoa'] },
        ],
        isTemplate: true,
        isActive: true,
      },
      {
        title: 'Muscle Gain — Surplus',
        category: 'muscle_gain',
        description: 'Lean bulk focus with training-day carbs.',
        meals: [
          { name: 'Breakfast', items: ['Greek yogurt, granola, banana'] },
          { name: 'Lunch', items: ['Rice, lean beef, greens'] },
          { name: 'Dinner', items: ['Salmon, sweet potato, broccoli'] },
        ],
        isTemplate: true,
        isActive: true,
      },
      {
        title: 'Maintenance — Balanced',
        category: 'maintenance',
        description: 'Stable energy for performance without aggressive cuts or bulks.',
        meals: [
          { name: 'Breakfast', items: ['Wholegrain toast, eggs, fruit'] },
          { name: 'Lunch', items: ['Turkey wrap + side salad'] },
          { name: 'Dinner', items: ['Pasta primavera + protein of choice'] },
        ],
        isTemplate: true,
        isActive: true,
      },
    ]);
    console.log('Seeded diet plan templates');
  }

  if (gym && owner && (await GymExpense.count({ where: { gymId: gym.id } })) === 0) {
    await GymExpense.bulkCreate([
      {
        gymId: gym.id,
        recordedById: owner.id,
        amount: 45000,
        category: 'rent',
        description: 'Sample monthly facility rent',
      },
      {
        gymId: gym.id,
        recordedById: owner.id,
        amount: 8000,
        category: 'utilities',
        description: 'Sample utilities',
      },
    ]);
    console.log('Seeded sample gym expenses');
  }

  console.log('Seed complete.');
  await sequelize.close();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
