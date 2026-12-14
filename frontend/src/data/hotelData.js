export const HOTEL_INFO = {
  name: 'BLACKWOOD',
  tagline: 'Luxury Stays. Seamless Reservations.',
  subtitle: 'A Singular Coastal Sanctuary',
  address: '18 Marine Drive, South Mumbai 400020, India',
  phone: '+91 22 4890 7700',
  email: 'concierge@blackwoodhotel.com',
  checkInTime: '3:00 PM',
  checkOutTime: '12:00 PM',
  heroImage:
    'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1800&q=85',
  introImage:
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
  aboutImage:
    'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1600&q=80',
};

export const ROOM_CATEGORIES = [
  { value: 'ALL', label: 'All Rooms' },
  { value: 'DELUXE', label: 'Deluxe Room' },
  { value: 'PREMIUM', label: 'Premium Room' },
];

export const HOTEL_ROOMS = [
  {
    id: 'deluxe-courtyard',
    roomNumber: '204',
    category: 'DELUXE',
    categoryLabel: 'Deluxe Room',
    title: 'Deluxe Courtyard Room',
    pricePerNight: 320,
    currency: 'USD',
    capacity: 2,
    bedConfiguration: '1 King Bed',
    sizeSqFt: 460,
    shortDescription:
      'Quietly appointed residence overlooking our manicured limestone courtyard, finished in warm walnut, brushed brass, and Belgian linen.',
    description:
      'Designed as an intimate retreat above the city, the Deluxe Courtyard Room pairs bespoke charcoal millwork with sun-washed ivory textiles. Enjoy acoustic glazing, a rain-shower marble bath, Nespresso bar, and attentive 24-hour room service.',
    amenities: [
      'King Featherbed',
      'Rain Shower Marble Bath',
      'Private Espresso Bar',
      'High-Speed Wi-Fi',
      'Smart Climate Control',
      '24/7 In-Room Service',
    ],
    images: [
      'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80',
    ],
    featured: true,
  },
  {
    id: 'deluxe-heritage',
    roomNumber: '312',
    category: 'DELUXE',
    categoryLabel: 'Deluxe Room',
    title: 'Deluxe Heritage Room',
    pricePerNight: 380,
    currency: 'USD',
    capacity: 3,
    bedConfiguration: '1 King Bed + Daybed',
    sizeSqFt: 520,
    shortDescription:
      'Elevated corner room with arched heritage windows, curated local art, and a sunlit reading alcove.',
    description:
      'Framed by tall arched windows and warm champagne-gold accents, the Deluxe Heritage Room offers generous proportions for solo connoisseurs or couples. Includes a dedicated writing desk, deep soaking tub, and curated evening turndown.',
    amenities: [
      'Arched City Views',
      'Deep Soaking Tub',
      'Dedicated Writing Desk',
      'High-Speed Wi-Fi',
      'Evening Turndown',
      'Acoustic Glazing',
    ],
    images: [
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1200&q=80',
    ],
    featured: false,
  },
  {
    id: 'premium-oceanfront',
    roomNumber: '501',
    category: 'PREMIUM',
    categoryLabel: 'Premium Room',
    title: 'Premium Oceanfront Room',
    pricePerNight: 540,
    currency: 'USD',
    capacity: 3,
    bedConfiguration: '1 Super King Bed',
    sizeSqFt: 680,
    shortDescription:
      'Expansive high-floor residence with uninterrupted Arabian Sea views, private Juliet balcony, and dedicated butler service.',
    description:
      'Our signature Premium Oceanfront Room commands sweeping sunset panoramas across the coastline. Featuring Italian travertine floors, a separate lounge area, dual-vanity bath, and complimentary private airport chauffeur transfer.',
    amenities: [
      'Panoramic Sea View',
      'Private Balcony',
      'Dedicated Butler',
      'Dual-Vanity Marble Bath',
      'Airport Chauffeur',
      'High-Speed Wi-Fi',
    ],
    images: [
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80',
    ],
    featured: true,
  },
  {
    id: 'premium-terrace',
    roomNumber: '608',
    category: 'PREMIUM',
    categoryLabel: 'Premium Room',
    title: 'Premium Terrace Room',
    pricePerNight: 620,
    currency: 'USD',
    capacity: 4,
    bedConfiguration: '1 Super King + Lounge Sofa',
    sizeSqFt: 760,
    shortDescription:
      'Top-floor sanctuary featuring a private landscaped terrace, bespoke dressing gallery, and priority concierge privileges.',
    description:
      'Crafted for extended luxury stays, the Premium Terrace Room opens onto a private stone terrace with lantern lighting. Guests enjoy tailored garment pressing, private lounge access, and seamless late check-out privileges.',
    amenities: [
      'Private Stone Terrace',
      'Dressing Gallery',
      'Private Lounge Access',
      'Garment Pressing',
      'Dedicated Butler',
      'Late Check-Out Priority',
    ],
    images: [
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    ],
    featured: true,
  },
];

export const HOTEL_FACILITIES = [
  {
    id: 'concierge',
    title: '24/7 Private Concierge',
    description: 'Tailored itineraries, private city transfers, and attentive round-the-clock guest care.',
    icon: 'Bell',
  },
  {
    id: 'pool',
    title: 'Rooftop Infinity Pool',
    description: 'Heated saltwater lap pool overlooking the coastline with private cabanas.',
    icon: 'Waves',
  },
  {
    id: 'chauffeur',
    title: 'Chauffeur Transfers',
    description: 'Complimentary luxury sedan pickup for Premium Room guests and private fleet access.',
    icon: 'Car',
  },
  {
    id: 'fitness',
    title: '24-Hour Fitness Studio',
    description: 'Technogym strength & cardio equipment in a calm, naturally lit pavilion.',
    icon: 'Dumbbell',
  },
  {
    id: 'wifi',
    title: 'Dedicated Fiber Wi-Fi',
    description: 'Enterprise-grade encrypted connectivity across all rooms and private lounges.',
    icon: 'Wifi',
  },
  {
    id: 'security',
    title: 'Discreet Valet & Security',
    description: 'Underground valet parking and 24-hour discreet property security.',
    icon: 'ShieldCheck',
  },
];

export const TESTIMONIALS = [
  {
    id: 't1',
    guestName: 'Aarav Mehta',
    origin: 'New Delhi',
    roomType: 'Premium Oceanfront Room',
    rating: 5,
    quote:
      'Every detail at BLACKWOOD feels deliberate—from the hush of the limestone lobby to the sea breeze from our balcony. Truly effortless hospitality.',
  },
  {
    id: 't2',
    guestName: 'Claire Vance',
    origin: 'London',
    roomType: 'Deluxe Courtyard Room',
    rating: 5,
    quote:
      'Rarely does a single-property hotel balance architectural restraint with such warmth. The Deluxe Courtyard Room was immaculate.',
  },
  {
    id: 't3',
    guestName: 'Rohan Kulkarni',
    origin: 'Bengaluru',
    roomType: 'Premium Terrace Room',
    rating: 5,
    quote:
      'The private terrace at dusk and the seamless check-in experience set BLACKWOOD apart from every chain hotel in the city.',
  },
];
