const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const env = require('../config/env');
const Hotel = require('../modules/hotels/hotel.model');
const Room = require('../modules/rooms/room.model');
const User = require('../modules/users/user.model');

const SEED_HOTEL = {
  name: 'BLACKWOOD Luxury Hotel',
  slug: 'blackwood-luxury-hotel',
  description:
    'An intimate coastal luxury sanctuary on Marine Drive offering bespoke Deluxe and Premium residences with discreet 24-hour hospitality.',
  category: 'LUXURY',
  address: {
    street: '18 Marine Drive',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    postalCode: '400020',
  },
  contactPhone: '+91 22 4890 7700',
  contactEmail: 'concierge@blackwood.com',
  starRating: 5,
  amenities: ['Wi-Fi', 'Infinity Pool', '24/7 Concierge', 'Valet Parking', 'Fitness Studio'],
  images: [
    'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1600&q=80',
  ],
  approvalStatus: 'APPROVED',
  isActive: true,
};

const DELUXE_IMAGES = [
  'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
];

const PREMIUM_IMAGES = [
  'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80',
];

const SEED_ROOMS = [
  // 10 Deluxe Rooms (₹3,000 - ₹4,500)
  {
    roomNumber: '101',
    title: 'Deluxe Courtyard King 101',
    type: 'DELUXE',
    description:
      'Serene ground-wing Deluxe residence overlooking the limestone courtyard with bespoke walnut furnishings and marble bath.',
    pricePerNight: 3000,
    maxOccupancy: 2,
    sizeSqFt: 420,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'City View'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '102',
    title: 'Deluxe Courtyard King 102',
    type: 'DELUXE',
    description:
      'Quiet Deluxe room finished in warm ivory linen, acoustic glazing, and a rainfall marble shower.',
    pricePerNight: 3200,
    maxOccupancy: 2,
    sizeSqFt: 430,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'City View'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '103',
    title: 'Deluxe Garden View 103',
    type: 'DELUXE',
    description:
      'Sunlit Deluxe room with arched windows, espresso bar, and dedicated workspace for effortless comfort.',
    pricePerNight: 3500,
    maxOccupancy: 2,
    sizeSqFt: 440,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '104',
    title: 'Deluxe Heritage King 104',
    type: 'DELUXE',
    description:
      'Refined Deluxe room combining heritage proportions with modern smart climate control and plush bedding.',
    pricePerNight: 3800,
    maxOccupancy: 2,
    sizeSqFt: 450,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '105',
    title: 'Deluxe Corner Residence 105',
    type: 'DELUXE',
    description:
      'Corner Deluxe room featuring dual-aspect windows, reading alcove, and curated minibar selection.',
    pricePerNight: 4000,
    maxOccupancy: 3,
    sizeSqFt: 470,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'City View'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '201',
    title: 'Deluxe Skyline King 201',
    type: 'DELUXE',
    description:
      'Second-floor Deluxe room offering elevated South Mumbai skyline views and understated champagne-gold accents.',
    pricePerNight: 3400,
    maxOccupancy: 2,
    sizeSqFt: 440,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'City View'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '202',
    title: 'Deluxe Skyline King 202',
    type: 'DELUXE',
    description:
      'Calm second-floor Deluxe residence with Belgian linens, work desk, and private marble bath.',
    pricePerNight: 3600,
    maxOccupancy: 2,
    sizeSqFt: 445,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'City View'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '203',
    title: 'Deluxe Promenade View 203',
    type: 'DELUXE',
    description:
      'Tastefully appointed Deluxe room overlooking Marine Drive promenade with evening turndown service.',
    pricePerNight: 3900,
    maxOccupancy: 2,
    sizeSqFt: 460,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'City View'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '204',
    title: 'Deluxe Family King 204',
    type: 'DELUXE',
    description:
      'Generous Deluxe room with king-size bed and lounge daybed, ideal for up to three guests.',
    pricePerNight: 4200,
    maxOccupancy: 3,
    sizeSqFt: 490,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'City View'],
    images: DELUXE_IMAGES,
  },
  {
    roomNumber: '205',
    title: 'Deluxe Grand Corner 205',
    type: 'DELUXE',
    description:
      'Our largest Deluxe corner room featuring a deep soaking tub, lounge seating, and panoramic city views.',
    pricePerNight: 4500,
    maxOccupancy: 3,
    sizeSqFt: 510,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'City View'],
    images: DELUXE_IMAGES,
  },

  // 5 Premium Rooms (₹5,000 - ₹7,500)
  {
    roomNumber: '301',
    title: 'Premium Oceanfront King 301',
    type: 'PREMIUM',
    description:
      'Expansive third-floor Premium residence with uninterrupted Arabian Sea views, Juliet balcony, and butler service.',
    pricePerNight: 5000,
    maxOccupancy: 3,
    sizeSqFt: 640,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'City View', 'Ocean View'],
    images: PREMIUM_IMAGES,
  },
  {
    roomNumber: '302',
    title: 'Premium Coastal Lounge 302',
    type: 'PREMIUM',
    description:
      'Elevated Premium room featuring Italian travertine floors, separate sitting lounge, and dual-vanity bath.',
    pricePerNight: 5500,
    maxOccupancy: 3,
    sizeSqFt: 680,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'City View', 'Butler Service'],
    images: PREMIUM_IMAGES,
  },
  {
    roomNumber: '303',
    title: 'Premium Sunset Balcony 303',
    type: 'PREMIUM',
    description:
      'Sun-drenched Premium sanctuary with a private sunset balcony, espresso bar, and luxury bath amenities.',
    pricePerNight: 6200,
    maxOccupancy: 3,
    sizeSqFt: 710,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'Private Balcony', 'City View'],
    images: PREMIUM_IMAGES,
  },
  {
    roomNumber: '304',
    title: 'Premium Club Terrace 304',
    type: 'PREMIUM',
    description:
      'Spacious Premium terrace residence designed for extended stays with dressing gallery and lounge sofa.',
    pricePerNight: 6800,
    maxOccupancy: 4,
    sizeSqFt: 750,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'Private Terrace', 'City View'],
    images: PREMIUM_IMAGES,
  },
  {
    roomNumber: '305',
    title: 'Premium Signature Oceanfront 305',
    type: 'PREMIUM',
    description:
      'Flagship Premium corner residence with panoramic coastline views, private stone terrace, and chauffeur privileges.',
    pricePerNight: 7500,
    maxOccupancy: 4,
    sizeSqFt: 820,
    amenities: ['Wi-Fi', 'Air Conditioning', 'Television', 'King-Size Bed', 'Private Bathroom', 'Minibar', 'Private Terrace', 'Butler Service'],
    images: PREMIUM_IMAGES,
  },
];

const DEMO_PASSWORDS = {
  CUSTOMER: process.env.SEED_CUSTOMER_PASSWORD || 'Customer@123',
  RECEPTIONIST: process.env.SEED_RECEPTIONIST_PASSWORD || 'Reception@123',
  ADMIN: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
};

const SEED_USERS = [
  {
    fullName: 'Rahul Sharma',
    email: 'rahul@example.com',
    phone: '+91 9820110001',
    role: 'CUSTOMER',
    password: DEMO_PASSWORDS.CUSTOMER,
  },
  {
    fullName: 'Priya Patil',
    email: 'priya@example.com',
    phone: '+91 9820110002',
    role: 'CUSTOMER',
    password: DEMO_PASSWORDS.CUSTOMER,
  },
  {
    fullName: 'Amit Deshmukh',
    email: 'amit@example.com',
    phone: '+91 9820110003',
    role: 'CUSTOMER',
    password: DEMO_PASSWORDS.CUSTOMER,
  },
  {
    fullName: 'Sneha Kulkarni',
    email: 'sneha@example.com',
    phone: '+91 9820110004',
    role: 'CUSTOMER',
    password: DEMO_PASSWORDS.CUSTOMER,
  },
  {
    fullName: 'Arjun Mehta',
    email: 'arjun@example.com',
    phone: '+91 9820110005',
    role: 'CUSTOMER',
    password: DEMO_PASSWORDS.CUSTOMER,
  },
  {
    fullName: 'Neha Joshi',
    email: 'receptionist@blackwood.com',
    phone: '+91 9820110010',
    role: 'RECEPTIONIST',
    password: DEMO_PASSWORDS.RECEPTIONIST,
  },
  {
    fullName: 'Blackwood Administrator',
    email: 'admin@blackwood.com',
    phone: '+91 9820110099',
    role: 'ADMIN',
    password: DEMO_PASSWORDS.ADMIN,
  },
];

const seedDatabase = async () => {
  if (env.nodeEnv === 'production') {
    throw new Error('Refusing to seed development demo credentials in production.');
  }

  // 1. Idempotently upsert the single BLACKWOOD flagship Hotel record
  const hotel = await Hotel.findOneAndUpdate(
    { slug: SEED_HOTEL.slug },
    { $setOnInsert: SEED_HOTEL },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  // 2. Idempotently upsert the 15 rooms (10 DELUXE, 5 PREMIUM)
  let roomsInserted = 0;
  for (const roomData of SEED_ROOMS) {
    const existing = await Room.findOne({
      hotelId: hotel._id,
      roomNumber: roomData.roomNumber,
    });
    if (!existing) {
      await Room.create({
        ...roomData,
        hotelId: hotel._id,
        currency: 'INR',
        bedCount: 1,
        bedType: 'King',
        status: 'AVAILABLE',
        isActive: true,
      });
      roomsInserted += 1;
    }
  }

  // 3. Idempotently upsert the 7 user accounts (5 CUSTOMER, 1 RECEPTIONIST, 1 ADMIN)
  //    Updates existing staff passwords in-place using bcrypt pre-save hook without creating duplicates
  let usersInserted = 0;
  let usersUpdated = 0;
  for (const userData of SEED_USERS) {
    const existing = await User.findOne({ email: userData.email.toLowerCase() });
    if (!existing) {
      const user = new User({
        fullName: userData.fullName,
        email: userData.email,
        phone: userData.phone,
        password: userData.password,
        role: userData.role,
        isActive: true,
      });
      await user.save();
      usersInserted += 1;
    } else if (['ADMIN', 'RECEPTIONIST'].includes(userData.role)) {
      existing.role = userData.role;
      existing.isActive = true;
      existing.password = userData.password;
      await existing.save();
      usersUpdated += 1;
    }
  }

  return { hotelId: hotel._id.toString(), roomsInserted, usersInserted, usersUpdated };
};

const clearSeededData = async (force = false) => {
  if (env.nodeEnv === 'production' && !force) {
    throw new Error(
      'Refusing to clear sample data in production without --force flag.'
    );
  }

  const hotel = await Hotel.findOne({ slug: SEED_HOTEL.slug }).select('_id');
  const seededRoomNumbers = SEED_ROOMS.map((r) => r.roomNumber);
  const seededEmails = SEED_USERS.map((u) => u.email.toLowerCase());

  const roomDeleteRes = hotel
    ? await Room.deleteMany({
        hotelId: hotel._id,
        roomNumber: { $in: seededRoomNumbers },
      })
    : { deletedCount: 0 };

  const userDeleteRes = await User.deleteMany({
    email: { $in: seededEmails },
  });

  return {
    roomsDeleted: roomDeleteRes.deletedCount || 0,
    usersDeleted: userDeleteRes.deletedCount || 0,
  };
};

const run = async () => {
  const args = process.argv.slice(2);
  const isClear = args.includes('--clear');
  const isForce = args.includes('--force');
  const isVerify = args.includes('--verify');

  const conn = await connectDB();
  if (!conn.connected) {
    console.error('Seeder aborted: Unable to connect to MongoDB.');
    process.exit(1);
  }

  try {
    if (isClear) {
      const cleared = await clearSeededData(isForce);
      console.log('BLACKWOOD sample data cleared:', cleared);
    } else if (isVerify) {
      const http = require('node:http');
      const app = require('../app');
      const emails = SEED_USERS.map((u) => u.email.toLowerCase());
      const users = await User.find({ email: { $in: emails } }).select('+password role email');
      const allHashed = users.length === 7 && users.every((u) => /^\$2[aby]\$/.test(u.password));

      const srv = await new Promise((resolve) => {
        const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
      });
      const base = `http://127.0.0.1:${srv.address().port}/api/v1`;

      const login = async (email, password) => {
        const res = await fetch(`${base}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        return { status: res.status, data: await res.json() };
      };
      const check = async (path, token) =>
        (await fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${token}` } })).status;

      const c = await login('rahul@example.com', DEMO_PASSWORDS.CUSTOMER);
      const r = await login('receptionist@blackwood.com', DEMO_PASSWORDS.RECEPTIONIST);
      const a = await login('admin@blackwood.com', DEMO_PASSWORDS.ADMIN);

      const adminRoleLogin = await fetch(`${base}/auth/login/admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@blackwood.com', password: DEMO_PASSWORDS.ADMIN }),
      });
      const recRoleLogin = await fetch(`${base}/auth/login/receptionist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'receptionist@blackwood.com',
          password: DEMO_PASSWORDS.RECEPTIONIST,
        }),
      });

      const adminCount = await User.countDocuments({ email: 'admin@blackwood.com' });
      const recCount = await User.countDocuments({ email: 'receptionist@blackwood.com' });

      const rbac = {
        customerToRooms: await check('/rooms', c.data.data.accessToken),
        customerToReception: await check('/reception/overview', c.data.data.accessToken),
        customerToAdmin: await check('/admin/overview', c.data.data.accessToken),
        receptionToReception: await check('/reception/overview', r.data.data.accessToken),
        receptionToAdmin: await check('/admin/overview', r.data.data.accessToken),
        adminToAdmin: await check('/admin/overview', a.data.data.accessToken),
      };

      await new Promise((resolve) => srv.close(resolve));
      console.log('Seeded users:', users.length, 'All bcrypt hashed:', allHashed);
      console.log('Account counts:', { adminCount, recCount });
      console.log('Role logins:', {
        customer: c.status,
        receptionist: r.status,
        admin: a.status,
        adminRoleEndpoint: adminRoleLogin.status,
        receptionistRoleEndpoint: recRoleLogin.status,
      });
      console.log('RBAC checks:', rbac);
    } else {
      const seeded = await seedDatabase();
      console.log('BLACKWOOD sample data seeded:', seeded);

      const [totalRooms, deluxeRooms, premiumRooms, customers, receptionists, admins] =
        await Promise.all([
          Room.countDocuments({
            hotelId: seeded.hotelId,
            roomNumber: { $in: SEED_ROOMS.map((r) => r.roomNumber) },
          }),
          Room.countDocuments({
            hotelId: seeded.hotelId,
            type: 'DELUXE',
            roomNumber: { $in: SEED_ROOMS.map((r) => r.roomNumber) },
          }),
          Room.countDocuments({
            hotelId: seeded.hotelId,
            type: 'PREMIUM',
            roomNumber: { $in: SEED_ROOMS.map((r) => r.roomNumber) },
          }),
          User.countDocuments({
            role: 'CUSTOMER',
            email: { $in: SEED_USERS.map((u) => u.email) },
          }),
          User.countDocuments({
            role: 'RECEPTIONIST',
            email: 'receptionist@blackwood.com',
          }),
          User.countDocuments({
            role: 'ADMIN',
            email: 'admin@blackwood.com',
          }),
        ]);

      console.log('Verification counts:', {
        totalRooms,
        deluxeRooms,
        premiumRooms,
        customers,
        receptionists,
        admins,
      });
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  run().catch((err) => {
    console.error(`Seeder failed: ${err.message}`);
    process.exit(1);
  });
}

module.exports = {
  SEED_HOTEL,
  SEED_ROOMS,
  SEED_USERS,
  DEMO_PASSWORDS,
  seedDatabase,
  clearSeededData,
};
