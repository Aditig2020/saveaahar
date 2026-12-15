import type { FoodRequest, Listing, Notification, User, Verification } from "@saveaahar/shared";

/*
 * Sample data for mock mode (VITE_MOCK=1), placed around Aligarh, Uttar Pradesh.
 * Every name here is made up for the demo. Nothing is shown outside mock mode.
 */

export interface MockUser extends User {
  password: string;
}

export interface MockState {
  users: MockUser[];
  listings: Listing[];
  requests: FoodRequest[];
  verifications: Verification[];
  notifications: (Notification & { userId: string })[];
  /** Extra delivered meals from before the demo's listings, so the impact page has history. */
  history: { day: string; meals: number; city: string }[];
  /** Listing ids whose donor chose not to share their phone number. */
  hidePhone: Record<string, boolean>;
  seq: number;
}

export const DEMO_PASSWORD = "password123";

export const DEMO_ACCOUNTS = [
  { email: "donor@demo.saveaahar.in", role: "donor" },
  { email: "volunteer@demo.saveaahar.in", role: "volunteer" },
  { email: "ngo@demo.saveaahar.in", role: "ngo" },
  { email: "admin@demo.saveaahar.in", role: "admin" },
] as const;

const iso = (ms: number) => new Date(ms).toISOString();

export function seedState(now = Date.now()): MockState {
  const min = 60_000;
  const hr = 60 * min;
  const day = 24 * hr;
  const created = iso(now - 40 * day);

  const base = {
    phone: null as string | null,
    orgName: null as string | null,
    donorKind: null as User["donorKind"],
    verified: false,
    lang: "en" as const,
    homeLat: null as number | null,
    homeLng: null as number | null,
    notifyRadiusKm: 10,
    createdAt: created,
    password: DEMO_PASSWORD,
    city: "Aligarh",
  };

  const users: MockUser[] = [
    { ...base, id: "u_donor", name: "Rakesh Gupta", email: "donor@demo.saveaahar.in", role: "donor", phone: "+91 98765 43210", orgName: "Annapurna Family Restaurant", donorKind: "restaurant", verified: true, homeLat: 27.8891, homeLng: 78.0868 },
    { ...base, id: "u_hall", name: "Suresh Agarwal", email: "hall@demo.saveaahar.in", role: "donor", phone: "+91 91234 56780", orgName: "Shubh Vivah Marriage Hall", donorKind: "marriage_hall", verified: true, homeLat: 27.9035, homeLng: 78.1002 },
    { ...base, id: "u_hostel", name: "Meena Sharma", email: "hostel@demo.saveaahar.in", role: "donor", phone: null, orgName: "Green Valley Girls Hostel", donorKind: "hostel_pg", verified: false, homeLat: 27.9152, homeLng: 78.0771 },
    { ...base, id: "u_vol", name: "Aman Verma", email: "volunteer@demo.saveaahar.in", role: "volunteer", phone: "+91 99887 76655", homeLat: 27.8974, homeLng: 78.088 },
    { ...base, id: "u_vol2", name: "Neha Khan", email: "volunteer2@demo.saveaahar.in", role: "volunteer", phone: null, homeLat: 27.9101, homeLng: 78.0805 },
    { ...base, id: "u_ngo", name: "Farhan Ali", email: "ngo@demo.saveaahar.in", role: "ngo", phone: "+91 90000 11122", orgName: "Roti Sewa Trust", verified: true, homeLat: 27.8842, homeLng: 78.0731 },
    { ...base, id: "u_ngo2", name: "Kavita Singh", email: "shelter@demo.saveaahar.in", role: "ngo", phone: null, orgName: "Aasra Night Shelter", verified: false, homeLat: 27.8925, homeLng: 78.0955 },
    { ...base, id: "u_admin", name: "SaveAahar Admin", email: "admin@demo.saveaahar.in", role: "admin" },
  ];

  const donorOf = (id: string): Listing["donor"] => {
    const u = users.find((x) => x.id === id)!;
    return { id: u.id, name: u.name, orgName: u.orgName, donorKind: u.donorKind, verified: u.verified, phone: u.phone };
  };
  const claimerOf = (id: string): NonNullable<Listing["claimedBy"]> => {
    const u = users.find((x) => x.id === id)!;
    return { id: u.id, name: u.name, orgName: u.orgName, verified: u.verified };
  };
  const safety = (preparedAt: number, allergens: string[] = []) => ({
    preparedAt: iso(preparedAt),
    keptCovered: true,
    keptAtSafeTemp: true,
    noSpoilage: true,
    hygienicContainers: true,
    allergens,
  });

  const listings: Listing[] = [
    {
      id: "l_restaurant",
      title: "Dal makhani, jeera rice and rotis",
      description: "Lunch buffet leftovers, untouched. Packed in foil trays.",
      foodType: "veg",
      category: "cooked",
      servings: 25,
      pickupFrom: iso(now - 20 * min),
      pickupUntil: iso(now + 95 * min),
      bestBefore: iso(now + 4 * hr),
      location: { address: "Annapurna Family Restaurant, Marris Road, Aligarh", lat: 27.8891, lng: 78.0868 },
      photos: [],
      safety: safety(now - 90 * min, ["milk"]),
      status: "available",
      donor: donorOf("u_donor"),
      claimedBy: null,
      servingsDelivered: null,
      deliveredTo: null,
      distanceKm: null,
      timeline: [{ status: "available", at: iso(now - 25 * min), by: "u_donor", note: null }],
      createdAt: iso(now - 25 * min),
    },
    {
      id: "l_hall",
      title: "Wedding dinner: paneer, pulao, puri and halwa",
      description: "Extra food from last night's reception, kept in the cold room. Bring your own containers if you can.",
      foodType: "veg",
      category: "cooked",
      servings: 120,
      pickupFrom: iso(now - 10 * min),
      pickupUntil: iso(now + 3 * hr),
      bestBefore: iso(now + 5 * hr),
      location: { address: "Shubh Vivah Marriage Hall, Ramghat Road, Aligarh", lat: 27.9035, lng: 78.1002 },
      photos: [],
      safety: safety(now - 3 * hr, ["milk", "gluten"]),
      status: "available",
      donor: donorOf("u_hall"),
      claimedBy: null,
      servingsDelivered: null,
      deliveredTo: null,
      distanceKm: null,
      timeline: [{ status: "available", at: iso(now - 15 * min), by: "u_hall", note: null }],
      createdAt: iso(now - 15 * min),
    },
    {
      id: "l_hostel",
      title: "Packed bread loaves and bananas",
      description: "Breakfast surplus from the hostel mess. Sealed bread, fresh bananas.",
      foodType: "vegan",
      category: "bakery",
      servings: 30,
      pickupFrom: iso(now + 30 * min),
      pickupUntil: iso(now + 6 * hr),
      bestBefore: iso(now + 30 * hr),
      location: { address: "Green Valley Girls Hostel, Civil Lines, Aligarh", lat: 27.9152, lng: 78.0771 },
      photos: [],
      safety: { ...safety(now - 2 * hr, ["gluten"]), keptAtSafeTemp: false },
      status: "available",
      donor: donorOf("u_hostel"),
      claimedBy: null,
      servingsDelivered: null,
      deliveredTo: null,
      distanceKm: null,
      timeline: [{ status: "available", at: iso(now - 5 * min), by: "u_hostel", note: null }],
      createdAt: iso(now - 5 * min),
    },
    {
      id: "l_claimed",
      title: "Chicken biryani",
      description: "Catering order that was over-made. Sealed handi.",
      foodType: "nonveg",
      category: "cooked",
      servings: 40,
      pickupFrom: iso(now - 60 * min),
      pickupUntil: iso(now + 60 * min),
      bestBefore: iso(now + 3 * hr),
      location: { address: "Annapurna Family Restaurant, Marris Road, Aligarh", lat: 27.8891, lng: 78.0868 },
      photos: [],
      safety: safety(now - 2 * hr),
      status: "claimed",
      donor: donorOf("u_donor"),
      claimedBy: claimerOf("u_vol"),
      servingsDelivered: null,
      deliveredTo: null,
      distanceKm: null,
      timeline: [
        { status: "available", at: iso(now - 70 * min), by: "u_donor", note: null },
        { status: "claimed", at: iso(now - 30 * min), by: "u_vol", note: null },
      ],
      createdAt: iso(now - 70 * min),
    },
    {
      id: "l_delivered",
      title: "Veg thali packets",
      description: "Office lunch order cancelled at the last minute.",
      foodType: "veg",
      category: "cooked",
      servings: 18,
      pickupFrom: iso(now - day - 3 * hr),
      pickupUntil: iso(now - day - hr),
      bestBefore: iso(now - day + hr),
      location: { address: "Annapurna Family Restaurant, Marris Road, Aligarh", lat: 27.8891, lng: 78.0868 },
      photos: [],
      safety: safety(now - day - 4 * hr),
      status: "delivered",
      donor: donorOf("u_donor"),
      claimedBy: claimerOf("u_ngo"),
      servingsDelivered: 18,
      deliveredTo: "Roti Sewa Trust community kitchen, Sasni Gate",
      distanceKm: null,
      timeline: [
        { status: "available", at: iso(now - day - 3 * hr), by: "u_donor", note: null },
        { status: "claimed", at: iso(now - day - 170 * min), by: "u_ngo", note: null },
        { status: "picked_up", at: iso(now - day - 130 * min), by: "u_ngo", note: null },
        { status: "delivered", at: iso(now - day - 90 * min), by: "u_ngo", note: "18 servings to Roti Sewa Trust community kitchen, Sasni Gate" },
      ],
      createdAt: iso(now - day - 3 * hr),
    },
  ];

  const requests: FoodRequest[] = [
    {
      id: "r_shelter",
      title: "Dinner for 50 people at the night shelter",
      servingsNeeded: 50,
      servingsReceived: 0,
      neededBy: iso(now + 4 * hr),
      foodType: "veg",
      location: { address: "Aasra Night Shelter, near Railway Road, Aligarh", lat: 27.8925, lng: 78.0955 },
      notes: "Soft food please, many elderly guests.",
      status: "open",
      ngo: { id: "u_ngo2", name: "Kavita Singh", orgName: "Aasra Night Shelter", verified: false },
      distanceKm: null,
      createdAt: iso(now - 2 * hr),
    },
    {
      id: "r_trust",
      title: "Lunch for 80 children",
      servingsNeeded: 80,
      servingsReceived: 18,
      neededBy: iso(now + 20 * hr),
      foodType: null,
      location: { address: "Roti Sewa Trust community kitchen, Sasni Gate, Aligarh", lat: 27.8842, lng: 78.0731 },
      notes: "",
      status: "open",
      ngo: { id: "u_ngo", name: "Farhan Ali", orgName: "Roti Sewa Trust", verified: true },
      distanceKm: null,
      createdAt: iso(now - 26 * hr),
    },
  ];

  const verifications: Verification[] = [
    {
      id: "v_shelter",
      user: { id: "u_ngo2", name: "Kavita Singh", orgName: "Aasra Night Shelter", role: "ngo", city: "Aligarh" },
      registrationNumber: "UP/2021/0281734",
      fssaiNumber: null,
      website: null,
      note: "Registered trust running a 40-bed night shelter.",
      status: "pending",
      createdAt: iso(now - 5 * hr),
    },
    {
      id: "v_hostel",
      user: { id: "u_hostel", name: "Meena Sharma", orgName: "Green Valley Girls Hostel", role: "donor", city: "Aligarh" },
      registrationNumber: "HOSTEL-ALG-1142",
      fssaiNumber: "12722999000123",
      website: null,
      note: "",
      status: "pending",
      createdAt: iso(now - 3 * hr),
    },
  ];

  const notifications: MockState["notifications"] = [
    { id: "n1", userId: "u_vol", kind: "listing_nearby", title: "New food near you", body: "Wedding dinner: paneer, pulao, puri and halwa · 120 servings", link: "/listings/l_hall", read: false, createdAt: iso(now - 15 * min) },
    { id: "n2", userId: "u_donor", kind: "listing_claimed", title: "Your food was claimed", body: "Aman Verma will pick up Chicken biryani.", link: "/listings/l_claimed", read: false, createdAt: iso(now - 30 * min) },
    { id: "n3", userId: "u_donor", kind: "listing_delivered", title: "Delivered!", body: "Veg thali packets reached 18 people.", link: "/listings/l_delivered", read: true, createdAt: iso(now - day) },
  ];

  // A month of earlier deliveries for the impact chart.
  const history: MockState["history"] = [];
  for (let i = 29; i >= 2; i--) {
    const d = new Date(now - i * day).toISOString().slice(0, 10);
    const meals = 20 + ((i * 37) % 55);
    history.push({ day: d, meals, city: i % 5 === 0 ? "Hathras" : "Aligarh" });
  }

  return { users, listings, requests, verifications, notifications, history, hidePhone: {}, seq: 100 };
}
