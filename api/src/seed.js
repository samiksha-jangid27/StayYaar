import { pathToFileURL } from 'node:url';
import { hashPassword } from './auth.js';
import { openDatabase } from './database.js';
import { listingSchema, monthlyTotal } from '@stayyaar/domain';

export const DEMO_PASSWORD = 'StayYaarDemo!2026';
const photo = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=85`;
const rooms = [
  [
    'sunlit-indiranagar',
    'The Sunday House',
    'Bengaluru',
    'Indiranagar',
    'Private room',
    14500,
    1200,
    29000,
    'photo-1616486338812-3dadae4b4ace',
    ['Wi-Fi', 'Kitchen', 'Laundry'],
    'A quiet corner in a leafy neighbourhood. A private bedroom, a shared living room, and enough space to make your own morning ritual.',
    'You would share the home with two other residents. Household routines have not yet been provided.',
  ],
  [
    'terrace-jaipur',
    'A little pink-city peace',
    'Jaipur',
    'Malviya Nagar',
    'PG',
    8500,
    500,
    8500,
    'photo-1615874959474-d609969a20ed',
    ['Wi-Fi', 'Meals', 'Power backup'],
    'A bright PG with a terrace for evening chai. Meals and Wi-Fi are included; electricity is billed separately by meter.',
    'Two people per bedroom. Six residents share the common lounge and kitchen.',
  ],
  [
    'pune-shared',
    'Room for a new chapter',
    'Pune',
    'Viman Nagar',
    'Shared room',
    7000,
    800,
    14000,
    'photo-1522708323590-d24dbb6b0267',
    ['Wi-Fi', 'Kitchen', 'Laundry', 'Parking'],
    'A shared bedroom in an airy apartment close to local cafés and everyday essentials. Monthly costs are itemised below.',
    'You would have one same-room roommate and two other residents in the home.',
  ],
  [
    'delhi-studio',
    'Your own city hideaway',
    'Delhi',
    'Saket',
    'Entire home',
    22000,
    1500,
    44000,
    'photo-1560448204-e02f11c3d0e2',
    ['Wi-Fi', 'Kitchen', 'Air conditioning', 'Pet friendly'],
    'A furnished studio for a longer work trip or a fresh start. A compact kitchen, dedicated desk, and space that is entirely yours.',
    'The entire studio is for your household. No unrelated housemates.',
  ],
  [
    'bengaluru-coliving',
    'The window-seat room',
    'Bengaluru',
    'Koramangala',
    'Private room',
    12000,
    1000,
    24000,
    'photo-1618221195710-dd6b41faaea6',
    ['Wi-Fi', 'Kitchen', 'Power backup', 'Laundry'],
    'A private room with a sunny reading corner in a shared home. A practical base for work, study, and getting to know a new city.',
    'Three residents in total, each with a private bedroom. Common areas and two bathrooms are shared.',
  ],
  [
    'pune-hostel',
    'An easy landing',
    'Pune',
    'Kothrud',
    'Hostel',
    6000,
    400,
    6000,
    'photo-1590490360182-c33d57733427',
    ['Wi-Fi', 'Meals', 'Laundry'],
    'A simple hostel bed for anyone settling into Pune. Common study areas and monthly meal plans make everyday life a little easier.',
    'Three people per bedroom. Twelve residents share the floor’s common spaces.',
  ],
];

export async function seedDemo(db) {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Demo seeding is disabled in production');
  if (db.prepare('SELECT id FROM users WHERE id = ?').get('demo-owner')) return false;
  const password = await hashPassword(DEMO_PASSWORD);
  const now = new Date().toISOString();
  const availableFrom = now.slice(0, 10);
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run(
      'demo-owner',
      'Demo host',
      'owner@stayyaar.demo',
      password,
      'owner',
      now,
    );
    db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run(
      'demo-seeker',
      'Demo guest',
      'guest@stayyaar.demo',
      password,
      'seeker',
      now,
    );
    rooms.forEach(
      (
        [
          id,
          title,
          city,
          locality,
          type,
          rent,
          maintenance,
          deposit,
          image,
          amenities,
          description,
          householdNotes,
        ],
        index,
      ) => {
        const details = listingSchema.parse({
          title,
          city,
          locality,
          type,
          rent,
          maintenance,
          deposit,
          description,
          householdNotes,
          amenities,
          photos: [photo(image)],
          oneTimeFee: 0,
          utilities: index === 3 ? 'Not provided' : 'Metered separately',
          availableFrom,
          minStayMonths: index === 3 ? 1 : 3,
          noticeDays: 30,
          bedroomOccupants: type === 'Shared room' || type === 'PG' ? 2 : type === 'Hostel' ? 3 : 1,
          householdSize: [3, 6, 4, 1, 3, 12][index],
          bathrooms: [2, 3, 2, 1, 2, 4][index],
          houseRules:
            'Confirm quiet hours, guests, cleaning responsibilities, and all house rules with the owner before committing.',
          status: 'published',
        });
        db.prepare('INSERT INTO listings VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)').run(
          id,
          'demo-owner',
          city,
          type,
          monthlyTotal(details),
          'published',
          JSON.stringify(details),
          now,
          now,
        );
      },
    );
    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = openDatabase();
  try {
    console.log(
      (await seedDemo(db))
        ? 'Created six illustrative stays and two demo accounts. See README for credentials.'
        : 'Demo data already exists; nothing changed.',
    );
  } finally {
    db.close();
  }
}
