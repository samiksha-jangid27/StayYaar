import { z } from 'zod';

export const STAY_TYPES = ['Private room', 'Shared room', 'PG', 'Hostel', 'Entire home'];
export const AMENITIES = [
  'Wi-Fi',
  'Kitchen',
  'Laundry',
  'Air conditioning',
  'Parking',
  'Meals',
  'Power backup',
  'Pet friendly',
];
export const CITIES = ['Bengaluru', 'Delhi', 'Jaipur', 'Pune'];
export const money = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
export const monthlyTotal = (listing) => listing.rent + listing.maintenance;
export const moveInTotal = (listing) =>
  monthlyTotal(listing) + listing.deposit + listing.oneTimeFee;
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === value;
  }, 'Enter a valid date');
const amount = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : value),
  z.number().int().min(0).max(10000000),
);
export const listingSchema = z
  .object({
    title: z.string().trim().min(8).max(100),
    description: z.string().trim().min(40).max(4000),
    city: z.string().trim().min(2).max(60),
    locality: z.string().trim().min(2).max(100),
    type: z.enum(STAY_TYPES),
    rent: amount.refine((v) => v > 0, 'Rent must be greater than zero'),
    maintenance: amount,
    deposit: amount,
    oneTimeFee: amount,
    utilities: z.enum(['Included', 'Metered separately', 'Not provided']),
    availableFrom: dateSchema,
    minStayMonths: z.coerce.number().int().min(1).max(36),
    noticeDays: z.coerce.number().int().min(0).max(180),
    amenities: z.array(z.enum(AMENITIES)).max(AMENITIES.length),
    photos: z
      .array(
        z
          .string()
          .url()
          .refine((v) => v.startsWith('https://'), 'Use an HTTPS photo URL'),
      )
      .min(1)
      .max(6),
    bedroomOccupants: z.coerce.number().int().min(1).max(10),
    householdSize: z.coerce.number().int().min(1).max(30),
    bathrooms: z.coerce.number().int().min(1).max(15),
    householdNotes: z.string().trim().max(1000),
    houseRules: z.string().trim().max(1000),
    status: z.enum(['published', 'draft', 'archived']).default('published'),
  })
  .strict()
  .refine((v) => v.householdSize >= v.bedroomOccupants, {
    message: 'Household size cannot be smaller than bedroom occupancy',
    path: ['householdSize'],
  });
export const passwordSchema = z.string().min(12, 'Use at least 12 characters').max(128);
export const invitationTokenSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
);
export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    password: passwordSchema,
    role: z.enum(['seeker', 'owner']),
    invitationToken: invitationTokenSchema,
  })
  .strict();
export const loginSchema = z
  .object({
    email: z.email().transform((v) => v.toLowerCase()),
    password: z.string().min(1).max(128),
  })
  .strict();
export const inquirySchema = z
  .object({
    message: z.string().trim().min(20, 'Please write at least 20 characters').max(2000),
    moveIn: dateSchema,
  })
  .strict();
export const searchSchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    city: z.string().trim().max(60).optional(),
    type: z.enum(STAY_TYPES).optional(),
    maxRent: z.coerce.number().int().min(1).max(10000000).optional(),
    months: z.coerce.number().int().min(1).max(36).optional(),
    moveIn: dateSchema.optional(),
    amenities: z
      .string()
      .max(300)
      .optional()
      .transform((v) => (v ? v.split(',') : [])),
    sort: z.enum(['recommended', 'price-asc', 'price-desc', 'newest']).default('recommended'),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict();

export function listingInput(listing) {
  return Object.fromEntries(Object.keys(listingSchema.shape).map((key) => [key, listing[key]]));
}
